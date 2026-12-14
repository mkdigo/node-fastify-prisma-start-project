import { ValidationError } from '#shared/domain/errors/AppError.js';
import { Cellphone } from './Cellphone.js';

describe('Cellphone Value Object', () => {
  it('should be able to instance a cellphone', () => {
    expect(new Cellphone('+55 (11) 91234-1234')).toBeInstanceOf(Cellphone);
    expect(new Cellphone('(11) 91234-1234')).toBeInstanceOf(Cellphone);
  });

  it('should throw a ValidationError', () => {
    expect(() => {
      new Cellphone('+55(11) 91234-1234');
    }).toThrow(ValidationError);
    expect(() => {
      new Cellphone('+55 (11) 12345-1234');
    }).toThrow(ValidationError);
    expect(() => {
      new Cellphone('+55 (11) 912341234');
    }).toThrow(ValidationError);
    expect(() => {
      new Cellphone('55 (11) 91234-1234');
    }).toThrow(ValidationError);
    expect(() => {
      new Cellphone('11 91234-1234');
    }).toThrow(ValidationError);
  });
});
