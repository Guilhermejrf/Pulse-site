export const openapi = {
  openapi: '3.0.3',
  info: { title: 'PULSE NFC API', version: '1.0.0', description: 'API REST para doadores, pulseiras NFC, Hemope e administração.' },
  servers: [{ url: 'http://localhost:3000' }],
  components: { securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } } },
  paths: {
    '/health': { get: { summary: 'Verificação de saúde', responses: { '200': { description: 'Servidor disponível' } } } },
    '/api/auth/login': { post: { summary: 'Autentica um usuário', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['email', 'password'], properties: { email: { type: 'string', format: 'email' }, password: { type: 'string', format: 'password' } } } } } }, responses: { '200': { description: 'JWT e perfil' }, '401': { description: 'Credenciais inválidas' } } } },
    '/api/public/pulse/{identifier}': { get: { summary: 'Consulta pública e limitada de uma carteirinha', parameters: [{ name: 'identifier', in: 'path', required: true, schema: { type: 'string' } }], responses: { '200': { description: 'Carteirinha ativa' }, '404': { description: 'Não encontrada' }, '410': { description: 'Inativa, bloqueada ou desvinculada' } } } },
    '/api/me': { get: { summary: 'Resumo do doador autenticado', security: [{ bearerAuth: [] }], responses: { '200': { description: 'Perfil privado do doador' }, '401': { description: 'Não autenticado' } } } },
    '/api/me/donations': { get: { summary: 'Histórico do doador autenticado', security: [{ bearerAuth: [] }], responses: { '200': { description: 'Lista de doações' } } } },
    '/api/me/achievements': { get: { summary: 'Conquistas do doador autenticado', security: [{ bearerAuth: [] }], responses: { '200': { description: 'Lista de conquistas' } } } },
    '/api/admin/nfc/tags/{uid}': { get: { summary: 'Consulta tag por UID físico', security: [{ bearerAuth: [] }], parameters: [{ name: 'uid', in: 'path', required: true, schema: { type: 'string' } }], responses: { '200': { description: 'Situação da tag' }, '403': { description: 'Sem permissão' } } } },
    '/api/admin/nfc/tags': { post: { summary: 'Vincula e gera URL pública de uma tag', security: [{ bearerAuth: [] }], responses: { '201': { description: 'Tag criada' }, '409': { description: 'UID já cadastrado' } } } },
    '/api/admin/donations': { post: { summary: 'Registra uma doação com idempotência', security: [{ bearerAuth: [] }], parameters: [{ name: 'Idempotency-Key', in: 'header', required: true, schema: { type: 'string' } }], responses: { '201': { description: 'Doação registrada' }, '422': { description: 'Tag inativa ou dados inválidos' } } } },
  },
}
