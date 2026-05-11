import { Request, Response, NextFunction } from 'express';
import { Pool, PoolClient } from 'pg';

type TenantContext = {
  id: string;
  schema: string;
  timezone: string;
  shopIdentifier: string;
  displayNameEn?: string;
  displayNameAr?: string;
  logoUrl?: string;
  brandPrimary?: string;
  brandAccent?: string;
};

type LoginBody = {
  shopIdentifier: string;
  usernameOrEmail: string;
  password: string;
  locale?: 'en' | 'ar';
};

const SHOP_IDENTIFIER_PATTERN = /^[a-z0-9][a-z0-9-]{2,62}$/;

const ROLE_PERMISSIONS: Record<string, string[]> = {
  shop_admin: ['*'],
  manager: [
    'customers:read',
    'customers:write',
    'repairs:read',
    'repairs:write',
    'inventory:read',
    'inventory:write',
    'procurement:write',
    'pos:write',
    'reports:read',
    'accounting:read',
  ],
  technician: [
    'customers:read',
    'repairs:read',
    'repairs:work',
    'repairs:parts.attach',
    'inventory:read',
    'reports:own',
  ],
  cashier: [
    'customers:read',
    'customers:write',
    'repairs:read',
    'pos:write',
    'cash-drawer:write',
    'invoices:print',
  ],
};

export class SubscriptionBlockedError extends Error {
  constructor(public reason: string) {
    super(reason);
  }
}

export async function resolveTenantContext(pool: Pool, shopIdentifier: string): Promise<TenantContext> {
  const normalized = shopIdentifier.trim().toLowerCase();

  if (!SHOP_IDENTIFIER_PATTERN.test(normalized)) {
    throw new Error('TENANT_IDENTIFIER_INVALID');
  }

  const result = await pool.query(
    `SELECT id,
            schema_name,
            timezone,
            shop_identifier,
            display_name_en,
            display_name_ar,
            logo_url,
            brand_primary,
            brand_accent,
            is_active,
            blocked_reason
       FROM public.tenants
      WHERE shop_identifier = $1`,
    [normalized],
  );

  const tenant = result.rows[0];
  if (!tenant) throw new Error('TENANT_NOT_FOUND');
  if (!tenant.is_active) throw new SubscriptionBlockedError(tenant.blocked_reason || 'TENANT_INACTIVE');

  return {
    id: tenant.id,
    schema: tenant.schema_name,
    timezone: tenant.timezone,
    shopIdentifier: tenant.shop_identifier,
    displayNameEn: tenant.display_name_en,
    displayNameAr: tenant.display_name_ar,
    logoUrl: tenant.logo_url,
    brandPrimary: tenant.brand_primary,
    brandAccent: tenant.brand_accent,
  };
}

export async function buildBrandContext(pool: Pool, shopIdentifier: string) {
  const tenant = await resolveTenantContext(pool, shopIdentifier);
  const blockedResult = await pool.query(
    `SELECT public.is_subscription_blocked($1::uuid, now()) AS blocked`,
    [tenant.id],
  );

  return {
    shopIdentifier: tenant.shopIdentifier,
    displayNameEn: tenant.displayNameEn,
    displayNameAr: tenant.displayNameAr,
    logoUrl: tenant.logoUrl,
    brandPrimary: tenant.brandPrimary,
    brandAccent: tenant.brandAccent,
    subscriptionBlocked: Boolean(blockedResult.rows[0]?.blocked),
  };
}

export async function assertSubscriptionAllowed(pool: Pool, tenantId: string): Promise<void> {
  const result = await pool.query(
    `SELECT public.is_subscription_blocked($1::uuid, now()) AS blocked`,
    [tenantId],
  );

  if (result.rows[0]?.blocked) {
    throw new SubscriptionBlockedError('SUBSCRIPTION_OVERDUE_RENEWAL_REQUIRED');
  }
}

export async function withTenantClient<T>(
  pool: Pool,
  tenant: TenantContext,
  handler: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    await client.query('SELECT set_config($1, $2, true)', ['search_path', `${tenant.schema}, public`]);
    const value = await handler(client);
    await client.query('COMMIT');
    return value;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export function buildLoginHandler(pool: Pool, verifyPassword: Function, issueTokens: Function) {
  return async function login(req: Request<unknown, unknown, LoginBody>, res: Response, next: NextFunction) {
    try {
      const tenant = await resolveTenantContext(pool, req.body.shopIdentifier);
      await assertSubscriptionAllowed(pool, tenant.id);

      const session = await withTenantClient(pool, tenant, async (client) => {
        const userResult = await client.query(
          `SELECT id, email, username, password_hash, full_name, role, is_active
             FROM users
            WHERE (email = $1 OR username = $1)
            LIMIT 1`,
          [req.body.usernameOrEmail.trim().toLowerCase()],
        );

        const user = userResult.rows[0];
        if (!user || !user.is_active) throw new Error('INVALID_CREDENTIALS');

        const ok = await verifyPassword(user.password_hash, req.body.password);
        if (!ok) throw new Error('INVALID_CREDENTIALS');

        await client.query('UPDATE users SET last_login_at = now() WHERE id = $1', [user.id]);

        return issueTokens({
          tenantId: tenant.id,
          schema: tenant.schema,
          userId: user.id,
          role: user.role,
          permissions: ROLE_PERMISSIONS[user.role] || [],
          locale: req.body.locale || 'en',
          dir: req.body.locale === 'ar' ? 'rtl' : 'ltr',
        });
      });

      res.json({ data: session, meta: { direction: req.body.locale === 'ar' ? 'rtl' : 'ltr' }, errors: [] });
    } catch (error) {
      if (error instanceof SubscriptionBlockedError) {
        res.status(402).json({ data: null, errors: [{ code: 'SUBSCRIPTION_BLOCKED', message: error.reason }] });
        return;
      }
      next(error);
    }
  };
}

export function requirePermission(permission: string) {
  return function permissionMiddleware(req: Request, res: Response, next: NextFunction) {
    const session = (req as any).session;
    const permissions: string[] = session?.permissions || [];

    if (permissions.includes('*') || permissions.includes(permission)) {
      next();
      return;
    }

    res.status(403).json({
      data: null,
      meta: { requestId: (req as any).requestId },
      errors: [{ code: 'RBAC_DENIED', message: `Missing permission: ${permission}` }],
    });
  };
}

export function buildBrandContextHandler(pool: Pool) {
  return async function brandContext(req: Request, res: Response, next: NextFunction) {
    try {
      const shopIdentifier = String(req.query.shopIdentifier || '');
      const context = await buildBrandContext(pool, shopIdentifier);
      res.json({
        data: context,
        meta: { direction: 'ltr' },
        errors: [],
      });
    } catch (error) {
      next(error);
    }
  };
}
