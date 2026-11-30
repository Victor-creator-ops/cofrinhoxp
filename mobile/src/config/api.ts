/**
 * URL base da API do backend.
 *
 * COLOQUE AQUI o IP local da sua máquina Linux (a mesma rede Wi-Fi do celular):
 *   hostname -I | awk '{print $1}'
 * Exemplo final: http://192.168.0.15:3000/api
 *
 * Também é possível definir sem editar o código: EXPO_PUBLIC_API_URL=http://192.168.X.X:3000/api npm start
 */
export const API_URL: string = process.env.EXPO_PUBLIC_API_URL ?? 'http://192.168.1.91:3000/api';
