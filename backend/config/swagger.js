const swaggerSpec = {
  openapi: '3.0.3',
  info: {
    title: 'Telemedicine Chat System API — Hybrid Client-Server & WebSocket',
    version: '1.0.0',
    description:
      'REST API & Socket.IO specification for thesis prototype: "Implementasi Aplikasi Chat Telemedicine untuk Konsultasi Kesehatan Menggunakan Arsitektur Jaringan Hybrid Berbasis Client-Server dan WebSocket".\n\n' +
      '### Socket.IO Namespaces & Events\n' +
      '- **Block 2 (Hybrid Mode)**: `/hybrid` — Real-time Socket.IO messaging + REST message recovery via `GET /api/v1/conversations/{id}/messages/sync?after_sequence=...`.\n' +
      '- **Block 3 (WebSocket Only Mode)**: `/ws-only` — Real-time Socket.IO messaging only; REST recovery disabled.\n\n' +
      '#### Socket.IO Events & Payloads\n' +
      '1. `connection:authenticate` (Client -> Server): `{ token: string, conversation_id?: uuid, device_id?: string }`\n' +
      '2. `connection:authenticated` (Server -> Client): `{ user_id, role, name, device_id, chat_mode, namespace, authenticated_at }`\n' +
      '3. `message:send` (Client -> Server, with ACK callback): `{ client_message_id: uuid, conversation_id: uuid, content: string, client_sent_at?: ISO8601, device_id?: string }`\n' +
      '4. `message:ack` (Server -> Client): `{ status: "stored", duplicate: boolean, id: uuid, client_message_id: uuid, conversation_id: uuid, sequence_number: integer, server_received_at: ISO8601, chat_mode }`\n' +
      '5. `message:new` (Server -> Room): `{ id, client_message_id, conversation_id, sequence_number, sender_id, recipient_id, content, client_sent_at, server_received_at, client_received_at, delivery_status, receipts }`\n' +
      '6. `message:received` (Client -> Server -> Room): `{ conversation_id: uuid, message_id?: uuid, client_message_id?: uuid, sequence_number: integer, device_id?: string, client_received_at?: ISO8601 }`\n' +
      '7. `connection:ping` (Client -> Server): `{ client_timestamp?: ISO8601 }`\n' +
      '8. `connection:pong` (Server -> Client): `{ client_timestamp, server_timestamp, chat_mode }`\n' +
      '9. `connection:reconnected` (Client -> Server -> Client): `{ conversation_id: uuid, last_sequence: integer, device_id?: string }`\n' +
      '10. `connection:error` (Server -> Client): `{ code, message, details, chat_mode, timestamp }`',
  },
  servers: [
    { url: '/api/v1', description: 'Primary API v1 Base Path' },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
    schemas: {
      LoginRequest: {
        type: 'object',
        required: ['email', 'password'],
        properties: {
          email: { type: 'string', format: 'email' },
          password: { type: 'string', minLength: 8 },
          deviceId: { type: 'string' },
        },
      },
      RegisterRequest: {
        type: 'object',
        required: ['name', 'email', 'password'],
        properties: {
          name: { type: 'string' },
          email: { type: 'string', format: 'email' },
          password: { type: 'string', minLength: 8 },
          role: { type: 'string', enum: ['patient', 'doctor'] },
          specialization: { type: 'string' },
          strNumber: { type: 'string' },
          phone: { type: 'string' },
        },
      },
      CreateScheduleRequest: {
        type: 'object',
        required: ['scheduleDate', 'startTime', 'endTime'],
        properties: {
          scheduleDate: { type: 'string', example: '2026-12-15' },
          startTime: { type: 'string', example: '09:00' },
          endTime: { type: 'string', example: '09:30' },
          isAvailable: { type: 'boolean', default: true },
          notes: { type: 'string' },
        },
      },
      BookConsultationRequest: {
        type: 'object',
        required: ['scheduleId'],
        properties: {
          scheduleId: { type: 'string', format: 'uuid' },
          chiefComplaint: { type: 'string' },
          chatMode: { type: 'string', enum: ['hybrid', 'websocket_only'] },
          experimentId: { type: 'string', format: 'uuid', nullable: true },
        },
      },
      MedicalRecordRequest: {
        type: 'object',
        required: ['diagnosis'],
        properties: {
          subjective: { type: 'string' },
          objective: { type: 'string' },
          diagnosis: { type: 'string' },
          assessment: { type: 'string' },
          plan: { type: 'string' },
          notes: { type: 'string' },
        },
      },
      CreateExperimentRequest: {
        type: 'object',
        required: ['name', 'chatMode'],
        properties: {
          name: { type: 'string' },
          description: { type: 'string' },
          chatMode: { type: 'string', enum: ['hybrid', 'websocket_only'] },
          scenarioType: { type: 'string' },
          disruptionType: { type: 'string' },
          isDemo: { type: 'boolean', default: false },
          config: { type: 'object' },
        },
      },
    },
  },
  security: [{ bearerAuth: [] }],
  paths: {
    '/health': {
      get: {
        tags: ['System'],
        summary: 'REST API health check',
        security: [],
        responses: { 200: { description: 'Healthy' } },
      },
    },
    '/auth/register': {
      post: {
        tags: ['Authentication'],
        summary: 'Register patient or doctor account (Argon2id)',
        security: [],
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/RegisterRequest' } } } },
        responses: { 201: { description: 'Registered' }, 409: { description: 'Email exists' } },
      },
    },
    '/auth/login': {
      post: {
        tags: ['Authentication'],
        summary: 'Login and issue JWT access + rotated refresh token',
        security: [],
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/LoginRequest' } } } },
        responses: { 200: { description: 'Authenticated' }, 401: { description: 'Invalid credentials' } },
      },
    },
    '/auth/refresh': {
      post: {
        tags: ['Authentication'],
        summary: 'Rotate refresh token and issue new access token',
        security: [],
        responses: { 200: { description: 'Refreshed' }, 401: { description: 'Invalid or revoked token' } },
      },
    },
    '/auth/logout': {
      post: {
        tags: ['Authentication'],
        summary: 'Revoke refresh token and clear session cookie',
        responses: { 200: { description: 'Logged out' } },
      },
    },
    '/auth/me': {
      get: {
        tags: ['Authentication'],
        summary: 'Get authenticated user profile',
        responses: { 200: { description: 'Current user' } },
      },
    },
    '/users': {
      get: {
        tags: ['Users'],
        summary: 'List all users (Admin only)',
        responses: { 200: { description: 'User list' } },
      },
      post: {
        tags: ['Users'],
        summary: 'Create user by Admin',
        responses: { 201: { description: 'User created' } },
      },
    },
    '/users/{id}': {
      get: {
        tags: ['Users'],
        summary: 'Get user detail (Admin only)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: { 200: { description: 'User detail' } },
      },
      patch: {
        tags: ['Users'],
        summary: 'Update user or activate/deactivate account (Admin only)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: { 200: { description: 'User updated' } },
      },
    },
    '/users/profile/me': {
      put: {
        tags: ['Users'],
        summary: 'Update own profile',
        responses: { 200: { description: 'Profile updated' } },
      },
    },
    '/users/doctor/patients': {
      get: {
        tags: ['Users'],
        summary: 'List patients consulted by current doctor',
        responses: { 200: { description: 'Patient list' } },
      },
    },
    '/doctors': {
      get: {
        tags: ['Doctors'],
        summary: 'List doctors for directory',
        responses: { 200: { description: 'Doctor directory' } },
      },
    },
    '/doctors/{id}': {
      get: {
        tags: ['Doctors'],
        summary: 'Get doctor detail and schedules',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: { 200: { description: 'Doctor detail' } },
      },
    },
    '/schedules': {
      get: {
        tags: ['Schedules'],
        summary: 'List doctor schedules',
        parameters: [
          { name: 'doctorId', in: 'query', schema: { type: 'string', format: 'uuid' } },
          { name: 'onlyAvailable', in: 'query', schema: { type: 'boolean' } },
        ],
        responses: { 200: { description: 'Schedule list' } },
      },
      post: {
        tags: ['Schedules'],
        summary: 'Create doctor schedule slot',
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/CreateScheduleRequest' } } } },
        responses: { 201: { description: 'Schedule created' } },
      },
    },
    '/schedules/{id}': {
      patch: {
        tags: ['Schedules'],
        summary: 'Update schedule slot',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: { 200: { description: 'Schedule updated' } },
      },
      delete: {
        tags: ['Schedules'],
        summary: 'Delete unbooked schedule slot',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: { 200: { description: 'Schedule deleted' } },
      },
    },
    '/consultations': {
      get: {
        tags: ['Consultations'],
        summary: 'List consultations filtered by role',
        responses: { 200: { description: 'Consultations' } },
      },
      post: {
        tags: ['Consultations'],
        summary: 'Book consultation atomically using PostgreSQL transaction',
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/BookConsultationRequest' } } } },
        responses: { 201: { description: 'Booked' }, 409: { description: 'Slot already booked' } },
      },
    },
    '/consultations/{id}': {
      get: {
        tags: ['Consultations'],
        summary: 'Get consultation detail',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: { 200: { description: 'Consultation detail' } },
      },
    },
    '/consultations/{id}/status': {
      patch: {
        tags: ['Consultations'],
        summary: 'Update consultation status',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: { 200: { description: 'Updated' } },
      },
    },
    '/conversations': {
      get: {
        tags: ['Conversations'],
        summary: 'List conversations for current user',
        responses: { 200: { description: 'Conversation list' } },
      },
    },
    '/conversations/{id}': {
      get: {
        tags: ['Conversations'],
        summary: 'Get conversation metadata including locked chatMode',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: { 200: { description: 'Conversation detail' } },
      },
    },
    '/conversations/{id}/messages': {
      get: {
        tags: ['Messages'],
        summary: 'Get paginated message history ordered by sequence_number',
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } },
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 50 } },
        ],
        responses: { 200: { description: 'Paginated message history' } },
      },
    },
    '/conversations/{id}/messages/sync': {
      get: {
        tags: ['Message Synchronization'],
        summary: 'Hybrid mode only: recover missed messages after a given sequence_number',
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } },
          { name: 'after_sequence', in: 'query', required: true, schema: { type: 'integer', example: 20 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 50 } },
        ],
        responses: {
          200: { description: 'Missed messages recovered + pagination metadata' },
          403: { description: 'Disabled when conversation is in websocket_only mode' },
        },
      },
    },
    '/medical-records': {
      get: {
        tags: ['Medical Records'],
        summary: 'List medical records accessible to user',
        responses: { 200: { description: 'Medical records' } },
      },
    },
    '/medical-records/consultation/{consultationId}': {
      get: {
        tags: ['Medical Records'],
        summary: 'Get medical record for a consultation',
        parameters: [{ name: 'consultationId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: { 200: { description: 'Medical record' } },
      },
      put: {
        tags: ['Medical Records'],
        summary: 'Create or update medical record (Doctor/Admin)',
        parameters: [{ name: 'consultationId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/MedicalRecordRequest' } } } },
        responses: { 200: { description: 'Saved' } },
      },
    },
    '/experiments': {
      get: {
        tags: ['Experiments'],
        summary: 'List research experiments with calculated metrics (Admin)',
        responses: { 200: { description: 'Experiment list' } },
      },
      post: {
        tags: ['Experiments'],
        summary: 'Create new research experiment (Admin)',
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/CreateExperimentRequest' } } } },
        responses: { 201: { description: 'Created' } },
      },
    },
    '/experiments/metrics': {
      get: {
        tags: ['Research Metrics'],
        summary: 'Get aggregated Hybrid vs WebSocket-Only comparison metrics',
        parameters: [
          { name: 'chatMode', in: 'query', schema: { type: 'string', enum: ['hybrid', 'websocket_only'] } },
          { name: 'disruptionType', in: 'query', schema: { type: 'string' } },
          { name: 'includeDemo', in: 'query', schema: { type: 'boolean', default: true } },
        ],
        responses: { 200: { description: 'Aggregated metrics' } },
      },
    },
    '/experiments/logs': {
      get: {
        tags: ['Research Metrics'],
        summary: 'Query structured JSON experiment logs',
        responses: { 200: { description: 'Experiment logs' } },
      },
      post: {
        tags: ['Research Metrics'],
        summary: 'Record structured client/simulator experiment event',
        responses: { 201: { description: 'Log saved' } },
      },
    },
    '/experiments/{id}': {
      get: {
        tags: ['Experiments'],
        summary: 'Get detailed experiment logs, conversations, and metrics',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: { 200: { description: 'Experiment detail' } },
      },
    },
    '/experiments/{id}/export': {
      get: {
        tags: ['Experiments'],
        summary: 'Export experiment report and logs as JSON download',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: { 200: { description: 'JSON file export' } },
      },
    },
    '/system/settings': {
      get: {
        tags: ['System'],
        summary: 'Get architecture status and default CHAT_MODE',
        responses: { 200: { description: 'System settings' } },
      },
      put: {
        tags: ['System'],
        summary: 'Update default CHAT_MODE for new consultations (Admin)',
        responses: { 200: { description: 'Settings updated' } },
      },
    },
  },
};

module.exports = swaggerSpec;
