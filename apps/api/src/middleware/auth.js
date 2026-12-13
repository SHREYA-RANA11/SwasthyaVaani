
import jwt from 'jsonwebtoken';

export function signToken(user) {
  return jwt.sign(
    {
      id: user.id,
      role: user.role,
      region: user.region,
    },
    process.env.JWT_SECRET,
    { expiresIn: '7d' }
  );
}

// Verify JWT and attach user information to the request
export function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ')
    ? header.slice(7)
    : null;

  if (!token) {
    return res.status(401).json({ error: 'Not authenticated' });
  }

  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    return next();
  } catch (error) {
    console.error('[JWT ERROR]', error.message);

    return res.status(401).json({
      error: 'Invalid or expired token',
    });
  }
}

// Check user role separately
export const requireRole = (...roles) => (req, res, next) => {
  const actualRole = req.user?.role;

  console.log('[ROLE CHECK]', {
    method: req.method,
    path: req.originalUrl,
    actualRole,
    allowedRoles: roles,
  });

  if (roles.includes(actualRole)) {
    return next();
  }

  return res.status(403).json({
    error: 'Forbidden',
    actualRole: actualRole ?? null,
    allowedRoles: roles,
  });
};
