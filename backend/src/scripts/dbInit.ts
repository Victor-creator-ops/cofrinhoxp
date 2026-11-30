import { disconnectDatabase, initSchema } from '../config/database';

initSchema()
  .then(() => console.log('[db:init] schema aplicado com sucesso.'))
  .catch((error) => {
    console.error('[db:init] falha ao aplicar o schema:', error);
    process.exitCode = 1;
  })
  .finally(() => disconnectDatabase());
