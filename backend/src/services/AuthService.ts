import bcrypt from 'bcryptjs';
import jwt, { SignOptions } from 'jsonwebtoken';
import { env } from '../config/env';
import { UserRepository } from '../repositories/UserRepository';
import type { LoginInput, RegisterInput } from '../schemas';
import type { UserRow } from '../types/entities';
import { AppError } from '../utils/AppError';
import { toUsuarioDTO } from './dto';

const SALT_ROUNDS = 10;
// Hash fictício para igualar o tempo de resposta quando o e-mail não existe.
const DUMMY_HASH = bcrypt.hashSync('senha-ficticia', SALT_ROUNDS);

export class AuthService {
  constructor(private readonly users = new UserRepository()) {}

  async register({ nome, email, senha }: RegisterInput) {
    if (await this.users.findByEmail(email)) throw new AppError(409, 'E-mail já cadastrado.');
    const senhaHash = await bcrypt.hash(senha, SALT_ROUNDS);
    const user = await this.users.create({ nome, email, senhaHash });
    return { token: this.assinarToken(user), usuario: toUsuarioDTO(user) };
  }

  async login({ email, senha }: LoginInput) {
    const user = await this.users.findByEmail(email);
    const ok = await bcrypt.compare(senha, user?.senhaHash ?? DUMMY_HASH);
    if (!user || !ok) throw new AppError(401, 'E-mail ou senha inválidos.');
    return { token: this.assinarToken(user), usuario: toUsuarioDTO(user) };
  }

  private assinarToken(user: UserRow): string {
    return jwt.sign({ role: user.role }, env.JWT_SECRET, {
      subject: user.id,
      algorithm: 'HS256',
      expiresIn: env.JWT_EXPIRES_IN as SignOptions['expiresIn'],
    });
  }
}
