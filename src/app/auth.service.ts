import { computed, Injectable, signal } from '@angular/core';
import { Observable } from 'rxjs';
import { apiUrl, ComunicationSaltResponse, InitResponse, LoginDecryptedResponse, LoginResponse } from './types';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { CryptoKeys, SecureCryptoService } from './secure-crypto-service';


@Injectable({
  providedIn: 'root'
})
/* Služba pro uchovávání informací o uživateli a použití v jiných částech aplikace pomocí Data injection, jako globální objekt */
export class AuthService {
  private currentReponseSubject = signal<LoginDecryptedResponse | null>(null);
  public currentResponse = this.currentReponseSubject.asReadonly();
  public user = computed(() => this.currentReponseSubject()?.user ?? null);
  public comunicationSalt: string | null = null;

  //klice pro sifrovani
  private initKeys: CryptoKeys | null = null;
    
  constructor(private readonly httpClient: HttpClient, 
              private readonly cryptoService: SecureCryptoService) {
    // Pokus o načtení uživatele ze storage
    const userJson = localStorage.getItem('currentUser');
    if (userJson) {
      this.currentReponseSubject.set(JSON.parse(userJson));
    }
  }
  
  // Vrátí aktuální datum ve formátu YYYY:MM:DD 
  private getCurrentDate(): string { 
    const d = new Date(); 
    const year = d.getFullYear(); 
    const month = String(d.getMonth() + 1).padStart(2, '0'); 
    const day = String(d.getDate()).padStart(2, '0'); 
    return `${year}:${month}:${day}`; 
  }

  // XOR dekódování Base64 pomocí klíče dle dnešního data 
  private xorDecode(base64: string): string { 
    // 1) Base64 → Uint8Array 
    const binary = atob(base64); 
    const data = new Uint8Array(binary.length); 
    for (let i = 0; i < binary.length; i++) { 
      data[i] = binary.charCodeAt(i); 
    } 
    // 2) Generování klíče podle dnešního datumu 
    const dateKey = this.getCurrentDate(); 
    const keyBytes = new TextEncoder().encode(dateKey); 
    const result = new Uint8Array(data.length); 
    // 3) XOR operace 
    for (let i = 0; i < data.length; i++) { 
      result[i] = data[i] ^ keyBytes[i % keyBytes.length]; 
    } 
    // 4) Uint8Array → string 
    return new TextDecoder().decode(result); 
  }

  /* Metoda pro přihlášení uživatele (Uložení do FE aplikace k dalšímu užití v komponentách) */
  login(username: string, pwd: string): Observable<LoginDecryptedResponse> {
    const headers = new HttpHeaders({
      'Content-Type': 'application/json'
    });

    return new Observable<LoginDecryptedResponse>((observer) => {
      this.httpClient.request<InitResponse>("POST", apiUrl + '/api/log/init', { 
        body: { username: username },
        headers: headers 
      }).subscribe({
        next: (response) => {          
            //1.dešifrování odpovědi pomocí XOR a klíče dle dnešního data
          const decryptedResponse = this.xorDecode(response.salt);
        
          //2. Parsování JSONu a získání parametrů pro odvození klíčů
          const saltDB = decryptedResponse.slice(username.length, username.length + 10);
          const algorithm = decryptedResponse.slice(username.length + saltDB.length);

          //3.hashování hesla pro odvození klíčů
          const hashedPwd = this.cryptoService.HaswPwd(pwd, algorithm, saltDB);
          
          //4. odvození klíčů pro šifrování a HMAC
          this.initKeys = this.cryptoService.deriveKeys(hashedPwd, response.salt, response.iterations);

          //5. vytvoreni payloadu pro přihlášení a jeho šifrování
          const payload = JSON.stringify({
            username: username,
            password: hashedPwd,
            ts: new Date().toISOString(),
            agent: navigator.userAgent
          });

          //6. zašifrování payloadu
          const ciphertext_b64 = this.cryptoService.encrypt(payload, this.initKeys);

          const bodyRequest = {
            nonce: response.nonce,
            iv: this.cryptoService.toIvBase64(this.initKeys?.iv),
            ciphertext: ciphertext_b64,
            hmac: this.cryptoService.sign(ciphertext_b64, this.initKeys) 
          };
          //7. odeslání přihlašovacího požadavku
          this.httpClient.request<LoginResponse>('POST', apiUrl + '/api/log/login', {
            body: bodyRequest,
            headers
          }).subscribe({
            next: (response) => {   
              const jsonResponseAsString = this.cryptoService.decrypt(response.ciphertext, response.iv, response.hmac, this.initKeys);            
              const jsonResponse = jsonResponseAsString ? JSON.parse(jsonResponseAsString) : null;

              if (!jsonResponse || !jsonResponse.success) {
                this.currentReponseSubject.set(null);
                observer.error(new Error('Login failed'));
                return;
              }
              

              //priprava komunikacni soli
              this.httpClient.request<ComunicationSaltResponse>('GET', apiUrl + '/api/crypto/salt').subscribe({
                next: (response) => {
                  //uloz sul pro desifrovani dalsich komunikaci s backendem
                  this.comunicationSalt = response.commSalt;

                  //posli informace o přihlášeném uživateli do ostatních částí aplikace a ulož do storage
                  localStorage.setItem('currentUser', jsonResponseAsString ? JSON.stringify(jsonResponse) : '');
              
                  this.currentReponseSubject.set(jsonResponse as LoginDecryptedResponse);
                  observer.next(jsonResponse as LoginDecryptedResponse);
                  observer.complete();
                },
                error: (error) => {
                  console.error('Salt error:', error);
                  this.currentReponseSubject.set(null);
                  observer.error(error);
                }
              });
            },
            error: (error) => {
              console.error('Login error:', error);
              this.currentReponseSubject.set(null);
              observer.error(error);
            }
          });
        },
        error: (error) => {
          console.error('Init error:', error);
          this.currentReponseSubject.set(null);
          observer.error(error);
        }
      });
    });
  }

  /* Metoda pro odhlášení uživatele (Smazání z paměti FE aplikace) */
  logout(): void {
      localStorage.removeItem('currentUser');
      this.currentReponseSubject.set(null);    
  }

  /* Metoda, která vrací uživatelův přihlašovací token nebo null, když není přihlášen */
  getToken(): string | null {
    const response = this.currentReponseSubject();
    return response ? response.user.hesloTabulkaUrHesla : null;
  }

  /* Metoda, která vrací true nebo false podle toho, jestli je uživatel přihlášený */
  isLoggedIn(): boolean {
    return this.currentReponseSubject() !== null;
  }
}
