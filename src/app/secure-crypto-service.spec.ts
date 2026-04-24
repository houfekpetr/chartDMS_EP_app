import { TestBed } from '@angular/core/testing';

import { SecureCryptoService } from './secure-crypto-service';

describe('SecureCryptoService', () => {
  let service: SecureCryptoService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(SecureCryptoService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
