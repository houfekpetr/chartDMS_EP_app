import { Component, signal } from '@angular/core';
import { ChartDMSEP } from "./chart-dms-ep/chart-dms-ep";
import { ActivatedRoute, Router } from '@angular/router';
import { ApiService } from './api-service';
import { apiUrl, AutoLoginResponse, LoginResponse } from './types';
import { HttpClient } from '@angular/common/http';
import { SecureCryptoService } from './secure-crypto-service';

@Component({
  selector: 'app-root',
  imports: [ChartDMSEP],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
  protected readonly title = signal('chartDMS_EP_app');  
  

  constructor(private readonly httpclient : HttpClient,
              private readonly cryptoService: SecureCryptoService,
              private readonly route: ActivatedRoute,
              private readonly router: Router,
              private readonly apiService: ApiService) {
  }
  
  handleMessage(event: MessageEvent) {
    // ✅ Bezpečnostní kontrola
    if (event.origin !== 'http://localhost:4200') {
      return;
    }
    
    if (event.data?.type === 'AUTOLOGIN_TOKEN') {
      const token = event.data.token;
          
      this.apiService.processAutologin(token ?? '').subscribe({
        next: (response) => {
          console.log('Auto-login successful:', response); 
          if (response.status === 'ok') {          
            this.apiService.getData(response, token);
            this.router.navigate(['/']);        
          } else {
            console.error('Auto-login failed');
            return;
          } 
        },
        error: (err) => {
          console.error('Auto-login error:', err);
          return;
        }
      });
    }
  }

  ngOnInit() {        
    window.addEventListener('message', this.handleMessage.bind(this));            
  }
}
