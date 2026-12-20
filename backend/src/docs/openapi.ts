export const openApiDocument = {
  openapi: '3.0.3',
  info: {
    title: 'Sunphora API',
    version: '1.0.0',
    description:
      'REST API for the Sunphora platform — solar cold storage and solar water pump management, IoT telemetry, alerts, preventive maintenance, financing and analytics. All telemetry is simulated for demonstration.',
  },
  servers: [{ url: 'http://localhost:4000', description: 'Local development' }],
  tags: [
    { name: 'Auth' },
    { name: 'Users' },
    { name: 'Installations' },
    { name: 'Telemetry' },
    { name: 'Alerts' },
    { name: 'Maintenance' },
    { name: 'Financing' },
    { name: 'Analytics' },
    { name: 'Reports' },
    { name: 'Notifications' },
    { name: 'Simulation' },
    { name: 'Administration' },
  ],
  components: {
    securitySchemes: {
      cookieAuth: { type: 'apiKey', in: 'cookie', name: 'sunphora_access' },
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
    },
    schemas: {
      Error: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: false },
          error: {
            type: 'object',
            properties: { code: { type: 'string' }, message: { type: 'string' }, details: { type: 'array', items: { type: 'object' } } },
          },
        },
      },
      User: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          name: { type: 'string' },
          email: { type: 'string', format: 'email' },
          role: { type: 'string', enum: ['SUPER_ADMIN', 'OWNER', 'FARMER', 'TECHNICIAN', 'FINANCE'] },
          phone: { type: 'string' },
          active: { type: 'boolean' },
        },
      },
      LoginRequest: {
        type: 'object',
        required: ['email', 'password'],
        properties: { email: { type: 'string', format: 'email' }, password: { type: 'string', minLength: 8 } },
      },
    },
  },
  security: [{ cookieAuth: [] }],
  paths: {
    '/api/v1/health': {
      get: { tags: ['Auth'], security: [], summary: 'Service health check', responses: { 200: { description: 'OK' } } },
    },
    '/api/v1/auth/register': {
      post: {
        tags: ['Auth'],
        security: [],
        summary: 'Register a farmer or owner account',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['name', 'email', 'password'],
                properties: {
                  name: { type: 'string' },
                  email: { type: 'string', format: 'email' },
                  password: { type: 'string', minLength: 8 },
                  phone: { type: 'string' },
                  role: { type: 'string', enum: ['FARMER', 'OWNER'] },
                  address: {
                    type: 'object',
                    properties: { village: { type: 'string' }, district: { type: 'string' }, state: { type: 'string' } },
                  },
                },
              },
            },
          },
        },
        responses: { 201: { description: 'Created' }, 409: { description: 'Email already registered' }, 422: { description: 'Validation error' } },
      },
    },
    '/api/v1/auth/login': {
      post: {
        tags: ['Auth'],
        security: [],
        summary: 'Sign in and set HttpOnly auth cookies',
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/LoginRequest' } } } },
        responses: { 200: { description: 'Signed in' }, 401: { description: 'Invalid credentials' } },
      },
    },
    '/api/v1/auth/refresh': {
      post: { tags: ['Auth'], summary: 'Rotate access token using the refresh cookie', responses: { 200: { description: 'Refreshed' }, 401: { description: 'Invalid refresh token' } } },
    },
    '/api/v1/auth/logout': {
      post: { tags: ['Auth'], summary: 'Clear auth cookies', responses: { 200: { description: 'Logged out' } } },
    },
    '/api/v1/auth/me': {
      get: { tags: ['Auth'], summary: 'Current user profile', responses: { 200: { description: 'Profile' }, 401: { description: 'Unauthorized' } } },
      patch: { tags: ['Auth'], summary: 'Update own profile', responses: { 200: { description: 'Updated' } } },
    },
    '/api/v1/auth/change-password': {
      post: { tags: ['Auth'], summary: 'Change password', responses: { 200: { description: 'Changed' }, 400: { description: 'Current password incorrect' } } },
    },
    '/api/v1/users': {
      get: { tags: ['Users'], summary: 'List users (admin, finance, owner)', responses: { 200: { description: 'Paginated users' } } },
      post: { tags: ['Users'], summary: 'Create a user (admin)', responses: { 201: { description: 'Created' } } },
    },
    '/api/v1/users/options': {
      get: { tags: ['Users'], summary: 'Lightweight user lookups for selects', responses: { 200: { description: 'Options' } } },
    },
    '/api/v1/users/{id}': {
      get: { tags: ['Users'], summary: 'Get user', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'User' } } },
      patch: { tags: ['Users'], summary: 'Update user (admin)', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Updated' } } },
    },
    '/api/v1/installations': {
      get: { tags: ['Installations'], summary: 'List installations scoped to the caller', responses: { 200: { description: 'Paginated installations' } } },
      post: { tags: ['Installations'], summary: 'Register an installation (admin, owner)', responses: { 201: { description: 'Created' } } },
    },
    '/api/v1/installations/{id}': {
      get: { tags: ['Installations'], summary: 'Installation details, sensors, health and schedules', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Details' } } },
      patch: { tags: ['Installations'], summary: 'Update installation (admin, owner)', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Updated' } } },
      delete: { tags: ['Installations'], summary: 'Deactivate installation', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Deactivated' } } },
    },
    '/api/v1/installations/{id}/sensors': {
      get: { tags: ['Telemetry'], summary: 'Sensor registry and latest values', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Sensors' } } },
    },
    '/api/v1/installations/{id}/readings': {
      get: {
        tags: ['Telemetry'],
        summary: 'Historical readings (raw or bucketed)',
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'sensorType', in: 'query', schema: { type: 'string' } },
          { name: 'from', in: 'query', schema: { type: 'string', format: 'date-time' } },
          { name: 'to', in: 'query', schema: { type: 'string', format: 'date-time' } },
          { name: 'bucket', in: 'query', schema: { type: 'string', enum: ['raw', 'hour', 'day'] } },
          { name: 'limit', in: 'query', schema: { type: 'integer' } },
        ],
        responses: { 200: { description: 'Readings' } },
      },
    },
    '/api/v1/installations/{id}/simulate': {
      post: { tags: ['Simulation'], summary: 'Generate one simulator tick for an installation', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Tick result' } } },
    },
    '/api/v1/installations/{id}/simulation': {
      put: { tags: ['Simulation'], summary: 'Set simulation scenario', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Scenario applied' } } },
    },
    '/api/v1/installations/{id}/simulation/history': {
      get: { tags: ['Simulation'], summary: 'Scenario history', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'History' } } },
    },
    '/api/v1/telemetry/ingest': {
      post: {
        tags: ['Telemetry'],
        security: [],
        summary: 'Ingest telemetry (service key in x-service-key or authenticated admin/owner)',
        parameters: [{ name: 'x-service-key', in: 'header', schema: { type: 'string' } }],
        responses: { 200: { description: 'Ingested' }, 401: { description: 'Missing or invalid service key' } },
      },
    },
    '/api/v1/alerts': {
      get: { tags: ['Alerts'], summary: 'List alerts with summary counts', responses: { 200: { description: 'Alerts' } } },
    },
    '/api/v1/alerts/{id}/acknowledge': {
      post: { tags: ['Alerts'], summary: 'Acknowledge an alert', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Acknowledged' } } },
    },
    '/api/v1/alerts/{id}/resolve': {
      post: { tags: ['Alerts'], summary: 'Resolve an alert manually', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Resolved' } } },
    },
    '/api/v1/maintenance': {
      get: { tags: ['Maintenance'], summary: 'List maintenance requests', responses: { 200: { description: 'Requests' } } },
      post: { tags: ['Maintenance'], summary: 'Raise a maintenance request', responses: { 201: { description: 'Created' } } },
    },
    '/api/v1/maintenance/{id}': {
      get: { tags: ['Maintenance'], summary: 'Request details with timeline', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Details' } } },
    },
    '/api/v1/maintenance/{id}/assign': {
      post: { tags: ['Maintenance'], summary: 'Assign a technician', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Assigned' } } },
    },
    '/api/v1/maintenance/{id}/status': {
      patch: { tags: ['Maintenance'], summary: 'Move request through its workflow', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Updated' } } },
    },
    '/api/v1/maintenance/{id}/record': {
      get: { tags: ['Maintenance'], summary: 'Get work record', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Record' } } },
      put: { tags: ['Maintenance'], summary: 'Save work record', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Saved' } } },
    },
    '/api/v1/maintenance/schedules': {
      get: { tags: ['Maintenance'], summary: 'List preventive schedules', responses: { 200: { description: 'Schedules' } } },
      post: { tags: ['Maintenance'], summary: 'Create preventive schedule', responses: { 201: { description: 'Created' } } },
    },
    '/api/v1/financing/plans': {
      get: { tags: ['Financing'], summary: 'List financing plans', responses: { 200: { description: 'Plans' } } },
      post: { tags: ['Financing'], summary: 'Create a plan (finance, admin)', responses: { 201: { description: 'Created' } } },
    },
    '/api/v1/financing/loans': {
      get: { tags: ['Financing'], summary: 'List loan applications', responses: { 200: { description: 'Loans' } } },
      post: { tags: ['Financing'], summary: 'Apply for financing (farmer)', responses: { 201: { description: 'Submitted' } } },
    },
    '/api/v1/financing/loans/{id}': {
      get: { tags: ['Financing'], summary: 'Loan details with schedule, payments and subsidy', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Loan' } } },
    },
    '/api/v1/financing/loans/{id}/review': {
      post: { tags: ['Financing'], summary: 'Move to review, approve or reject (finance, admin)', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Reviewed' } } },
    },
    '/api/v1/financing/payments': {
      get: { tags: ['Financing'], summary: 'List payments', responses: { 200: { description: 'Payments' } } },
      post: { tags: ['Financing'], summary: 'Record a repayment (finance, admin)', responses: { 201: { description: 'Recorded' } } },
    },
    '/api/v1/financing/subsidies': {
      get: { tags: ['Financing'], summary: 'List subsidies', responses: { 200: { description: 'Subsidies' } } },
    },
    '/api/v1/analytics/dashboard': {
      get: { tags: ['Analytics'], summary: 'Role-aware dashboard payload', responses: { 200: { description: 'Dashboard' } } },
    },
    '/api/v1/analytics/energy': {
      get: { tags: ['Analytics'], summary: 'Energy production time series', responses: { 200: { description: 'Series' } } },
    },
    '/api/v1/analytics/water': {
      get: { tags: ['Analytics'], summary: 'Water pumped time series', responses: { 200: { description: 'Series' } } },
    },
    '/api/v1/analytics/maintenance': {
      get: { tags: ['Analytics'], summary: 'Maintenance KPIs and technician workload', responses: { 200: { description: 'Analytics' } } },
    },
    '/api/v1/analytics/finance': {
      get: { tags: ['Analytics'], summary: 'Financing portfolio analytics', responses: { 200: { description: 'Analytics' } } },
    },
    '/api/v1/analytics/installations': {
      get: { tags: ['Analytics'], summary: 'Per-installation operational metrics', responses: { 200: { description: 'Analytics' } } },
    },
    '/api/v1/reports/installations.csv': {
      get: { tags: ['Reports'], summary: 'Installation register CSV', responses: { 200: { description: 'CSV file', content: { 'text/csv': {} } } } },
    },
    '/api/v1/reports/alerts.csv': {
      get: { tags: ['Reports'], summary: 'Alert log CSV', responses: { 200: { description: 'CSV file', content: { 'text/csv': {} } } } },
    },
    '/api/v1/reports/maintenance.csv': {
      get: { tags: ['Reports'], summary: 'Maintenance log CSV', responses: { 200: { description: 'CSV file', content: { 'text/csv': {} } } } },
    },
    '/api/v1/reports/usage.csv': {
      get: { tags: ['Reports'], summary: 'Energy and water usage CSV', responses: { 200: { description: 'CSV file', content: { 'text/csv': {} } } } },
    },
    '/api/v1/reports/loans.csv': {
      get: { tags: ['Reports'], summary: 'Loan portfolio CSV', responses: { 200: { description: 'CSV file', content: { 'text/csv': {} } } } },
    },
    '/api/v1/reports/payments.csv': {
      get: { tags: ['Reports'], summary: 'Repayment ledger CSV', responses: { 200: { description: 'CSV file', content: { 'text/csv': {} } } } },
    },
    '/api/v1/reports/installations/{id}.pdf': {
      get: { tags: ['Reports'], summary: 'Installation performance PDF', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'PDF file', content: { 'application/pdf': {} } } } },
    },
    '/api/v1/notifications': {
      get: { tags: ['Notifications'], summary: 'List notifications', responses: { 200: { description: 'Notifications' } } },
    },
    '/api/v1/notifications/unread-count': {
      get: { tags: ['Notifications'], summary: 'Unread badge count', responses: { 200: { description: 'Count' } } },
    },
    '/api/v1/notifications/{id}/read': {
      post: { tags: ['Notifications'], summary: 'Mark one notification read', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Marked' } } },
    },
    '/api/v1/notifications/read-all': {
      post: { tags: ['Notifications'], summary: 'Mark all notifications read', responses: { 200: { description: 'Marked' } } },
    },
    '/api/v1/simulation/catalog': {
      get: { tags: ['Simulation'], summary: 'Available simulation scenarios', responses: { 200: { description: 'Catalog' } } },
    },
    '/api/v1/simulation/status': {
      get: { tags: ['Simulation'], summary: 'Simulator engine status (admin)', responses: { 200: { description: 'Status' } } },
    },
    '/api/v1/simulation/start': {
      post: { tags: ['Simulation'], summary: 'Start the simulator loop (admin)', responses: { 200: { description: 'Started' } } },
    },
    '/api/v1/simulation/stop': {
      post: { tags: ['Simulation'], summary: 'Stop the simulator loop (admin)', responses: { 200: { description: 'Stopped' } } },
    },
    '/api/v1/simulation/tick': {
      post: { tags: ['Simulation'], summary: 'Run one simulator tick now (admin)', responses: { 200: { description: 'Ticked' } } },
    },
    '/api/v1/admin/settings': {
      get: { tags: ['Administration'], summary: 'List system settings (admin)', responses: { 200: { description: 'Settings' } } },
      put: { tags: ['Administration'], summary: 'Update system settings (admin)', responses: { 200: { description: 'Updated' } } },
    },
    '/api/v1/admin/fault-rules': {
      get: { tags: ['Administration'], summary: 'List fault rules (admin)', responses: { 200: { description: 'Rules' } } },
    },
    '/api/v1/admin/fault-rules/{key}': {
      get: { tags: ['Administration'], summary: 'Get a fault rule', parameters: [{ name: 'key', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Rule' } } },
      patch: { tags: ['Administration'], summary: 'Update a fault rule', parameters: [{ name: 'key', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Updated' } } },
    },
    '/api/v1/admin/audit-logs': {
      get: { tags: ['Administration'], summary: 'Search audit logs (admin)', responses: { 200: { description: 'Logs' } } },
    },
    '/api/v1/admin/system': {
      get: { tags: ['Administration'], summary: 'System status and counts (admin)', responses: { 200: { description: 'Status' } } },
    },
  },
} as const;
