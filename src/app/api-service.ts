import { Injectable, signal } from '@angular/core';
import { WebSocketSubject } from 'rxjs/webSocket';
import { apiUrl, apiUrlWs, AutoLoginResponse, CryptedCommonResponse, ChartDataSet } from './types';
import { CryptoKeys, SecureCryptoService } from './secure-crypto-service';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class ApiService {
  private socket$: WebSocketSubject<String> | undefined;
  private autoLoginResponse: AutoLoginResponse | null = null;

  labels = signal<number[]>([]);
  charts = signal<ChartDataSet[] | null>(null);  

  //klice pro sifrovani
  private initKeys: CryptoKeys | null = null;
  private onlineKeys: CryptoKeys | null = null;

  constructor(private readonly httpclient : HttpClient,
              private readonly cryptoService: SecureCryptoService) {
  }
  
  processAutologin(token: string) : Observable<AutoLoginResponse> {
    const salt = this.cryptoService.generateRandomPassword(20);
    
    return new Observable<AutoLoginResponse>((observer) => {      
      this.httpclient.request<CryptedCommonResponse>('POST', apiUrl +'/api/log/autologin', { body: { token, salt: salt } }).subscribe({        
        next: (response) => {                   
          //odvození klíčů pro komunikaci se serverem
          this.initKeys = this.cryptoService.deriveKeys(token, salt, 100000);

          const decrypted = this.cryptoService.decrypt(response.ciphertext, response.iv, response.hmac, this.initKeys);
          if (decrypted) {
              this.autoLoginResponse = JSON.parse(decrypted) as AutoLoginResponse;
              
              observer.next(this.autoLoginResponse);
              observer.complete();              
          }
        },
        error: (err) => {
          observer.error(err);
        }
      });
    });
  }

  /* Funkce na získání dat z API (Get) */
  getData(autoLoginResponse: AutoLoginResponse, salt: string): void {
    
    //rozebehneme websocket pro cteni
    const url = `${apiUrlWs}wsDmsEpCharts;jsessionid=${autoLoginResponse.sessionId}`;
    this.socket$ = new WebSocketSubject({
      url: url,
      deserializer: msg => msg.data,     // NEDESEARIALIZUJE → dá čistý text
      serializer: value => value         // neposílá JSON.stringify
    });

    
    this.socket$.asObservable().subscribe({
      next: (data: any) => {
          if (typeof data === 'string') {
            if (data === 'websocket is ready.') {
              
              // ==== password ====
              //misto hesla náhodny token
              const password = this.cryptoService.getPasswordRnd().toString();
              
              // ==== iterace ====
              const it = 10_000;              

              //odvození klíčů pro šifrování a HMAC
              this.onlineKeys = this.cryptoService.deriveKeys(password, salt, it);

              //priprav nasledujici data pro startovací zpravu websocket
              //iv, password, salt, action, ciphertext, hmac
              // ==== PAYLOAD ====
              const payload = JSON.stringify({
                mode: "online",
                ts: new Date().toISOString(),    
                agent: navigator.userAgent
              });              

              //zašifrování payloadu
              const ciphertext_b64 = this.cryptoService.encrypt(payload, this.onlineKeys);
              
              //poslani zpravy pro start komunikace
              const message = JSON.stringify({ iv: this.cryptoService.toIvBase64(this.onlineKeys.iv),
                ciphertext: ciphertext_b64,                
                iterations: it,    
                password : password,
                salt: salt,
                action: "run",
                mac : this.cryptoService.sign(ciphertext_b64, this.onlineKeys)
              });

              this.socket$?.next(message);

            } else {
              const response: CryptedCommonResponse = JSON.parse(data) as CryptedCommonResponse;            
              const decrypted = this.cryptoService.decrypt(response.ciphertext, response.iv, response.hmac, this.onlineKeys);
              if (decrypted) {
                const testObj = JSON.parse(decrypted); 
                if (typeof testObj === 'object') {
                  if ('status' in testObj && testObj.status === 'ok') {
                    console.log('WebSocket start successful, server response:', testObj);
                  }
                } else {                  
                  const chartObj = JSON.parse(JSON.parse(decrypted)) as ChartDataSet[]; //dvojité parsování, protože server posílá JSON v JSONu
                  if (Array.isArray(chartObj)) {
                    const charts = chartObj as ChartDataSet[];
                    if (charts && charts.length > 0) {
                      this.charts.set(charts);
                    }
                  }                
                }             
              }
            }            
          }                    
      },
      error: (err) => {
        console.error('Chyba WebSocket připojení:', err);
      },
      complete: () => console.log('WebSocket připojení uzavřeno')
    });
  } 

  ngOnDestroy() {
    console.log('ApiService ngOnDestroy called, closing WebSocket if open.');
    this.socket$?.complete();
  }  
}
