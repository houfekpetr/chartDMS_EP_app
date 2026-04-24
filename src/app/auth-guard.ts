import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { AuthService } from './auth.service';

/* Tento objekt slouží jako služba, kterou může použít router k ověření, jestli může klient přistoupit na nějakou cestu, je to jakýsi filtr */
export const authGuard: CanActivateFn = (route, state) => {
  const authService = inject(AuthService);  // --> Injektovaný AuthService
  const router = inject(Router);            // --> Injektovaný Router (Tohle se jinde dělá v prázdném konstruktoru)

  // Pokud uživatel není přihlášený, tato třída ho nepustí na domovoskou stránku a přesměruje ho na login
  if (!authService.isLoggedIn()) {    
    router.navigate(['/login']);
    return false; // zabránění přístupu cestu (hlavní stránku)
  }

  return true; // Povolení přístupu na cestu (hlavní stránku)
};
