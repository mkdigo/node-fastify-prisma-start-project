import { ValidationError } from '#shared/domain/errors/AppError.js';
import { Email } from './Email.js';

describe('Email Value Object', () => {
  it('should be able to instance an Email', () => {
    expect(new Email('contato@exemplo.com.br')).toBeInstanceOf(Email);
    expect(new Email('contato@exemplo.co.jp')).toBeInstanceOf(Email);
    expect(new Email('contato@exemplo.com')).toBeInstanceOf(Email);
  });

  it('should normalize case and surrounding spaces', () => {
    expect(new Email('  Joao.Silva@Mail.COM ').address).toBe(
      'joao.silva@mail.com',
    );
  });

  it('should throw an error', () => {
    const address = 'contatoexemplo.com.br';
    expect(() => {
      new Email(address);
    }).toThrow(ValidationError);
  });
});
