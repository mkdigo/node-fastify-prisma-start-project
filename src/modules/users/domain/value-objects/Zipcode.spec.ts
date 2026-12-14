import { ValidationError } from '#shared/domain/errors/AppError.js';
import { Zipcode } from './Zipcode.js';

describe('Zipcode Value Object', () => {
  it('should be able to instance a zipcode', () => {
    expect(new Zipcode('12345-123')).toBeInstanceOf(Zipcode);
  });

  it('should throw a ValidationError', () => {
    expect(() => {
      new Zipcode('123');
    }).toThrow(ValidationError);
    expect(() => {
      new Zipcode('1234-123');
    }).toThrow(ValidationError);
    expect(() => {
      new Zipcode('12345-12');
    }).toThrow(ValidationError);
    expect(() => {
      new Zipcode('12345-1234');
    }).toThrow(ValidationError);
    expect(() => {
      new Zipcode('12345123');
    }).toThrow(ValidationError);
  });
});
