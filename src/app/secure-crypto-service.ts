import * as CryptoJS from 'crypto-js';
import { Injectable } from '@angular/core';

//objekt pro uchovani odvozenych klicu a IV pro HMAC
export interface CryptoKeys {
  aesKey: CryptoJS.lib.WordArray;
  hmacKey: CryptoJS.lib.WordArray;
  iv: CryptoJS.lib.WordArray;
}

@Injectable({
  providedIn: 'root'
})
export class SecureCryptoService {
    
  // funkce pro generování náhodného hesla
  generateRandomPassword(length: number = 16): string {
      const charset = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
      const randomValues = CryptoJS.lib.WordArray.random(length);
      let pass = "";
      for (let i = 0; i < length; i++) {
          pass += charset[(randomValues.words[i] >>> 0) % charset.length];
      }
     
      return pass;
  }

  toIvBase64(iv: CryptoJS.lib.WordArray | undefined): string {
    return iv?.toString(CryptoJS.enc.Base64) || '';
  }


  // Generování náhodného IV
  private getIv(): CryptoJS.lib.WordArray {
    return CryptoJS.lib.WordArray.random(16);
  }

  // Generování náhodného passwordu pro WebSocket komunikaci
  public getPasswordRnd(): CryptoJS.lib.WordArray {
    return CryptoJS.lib.WordArray.random(16);
  }

  // Odvození klíču z hesla a soli
  deriveKeys(hashedPwd: string, saltDecrypt: string, iterations: number): CryptoKeys {
    const saltArray = CryptoJS.enc.Base64.parse(saltDecrypt);
    //odvozeni master key
    // 64 bytes = 512 bits → /32 = 16 words → /4 = 16 words
    const masterKey = CryptoJS.PBKDF2(hashedPwd, saltArray, {
      keySize: 64 / 4,
      iterations: iterations,
      hasher: CryptoJS.algo.SHA256      
    });
    
    const aesKey = CryptoJS.lib.WordArray.create(masterKey.words.slice(0, 8));
    const hmacKey = CryptoJS.lib.WordArray.create(masterKey.words.slice(8, 16)); 
    
    const res: CryptoKeys = { aesKey, hmacKey, iv: this.getIv() };
    return res;
  }    
  
  // Šifrování + HMAC
  encryptWithData(plaintext: string, aesKey: any, ivHex: string): string {
    
    const iv = CryptoJS.enc.Hex.parse(ivHex);
    const cipher = CryptoJS.AES.encrypt(plaintext, aesKey, {
      iv, mode: CryptoJS.mode.CBC, padding: CryptoJS.pad.Pkcs7
    });
    return cipher.ciphertext.toString(CryptoJS.enc.Base64);
  }

  encrypt(plaintext: string, keys: CryptoKeys | null): string {        
    if (!keys) {
      throw new Error('Invalid key index. Call deriveKeys() first.');
    }
    const encrypted = CryptoJS.AES.encrypt(plaintext, keys.aesKey, {
      iv: keys.iv, mode: CryptoJS.mode.CBC, padding: CryptoJS.pad.Pkcs7
    });
    return encrypted.ciphertext.toString(CryptoJS.enc.Base64);
  }

  
  sign(cipherB64: string, keys: CryptoKeys | null) : String {
    if (!keys) {
      throw new Error('Invalid key index. Call deriveKeys() first.');
    }
    const macData = keys.iv.clone().concat(CryptoJS.enc.Base64.parse(cipherB64));
    return CryptoJS.enc.Base64.stringify(CryptoJS.HmacSHA256(macData, keys.hmacKey));
  }
  
  // Dešifrování + ověření HMAC
  decrypt(cipherB64: string, iv: string,receivedHmac: string, keys: CryptoKeys | null): string | null {
    if (!keys) {
      throw new Error('Invalid key index. Call deriveKeys() first.');
    }
    // 1) Parse IV + ciphertext
    const ivRead = CryptoJS.enc.Base64.parse(iv);
    const cipherTextRead = CryptoJS.enc.Base64.parse(cipherB64);

    // 2) Vytvořit stejné data jako při sign()
    const macData = ivRead.clone().concat(cipherTextRead);
    const hmac = CryptoJS.HmacSHA256(macData, keys.hmacKey).toString(CryptoJS.enc.Base64);
    
    // 3) Ověřit HMAC
    if (hmac.toLowerCase() !== receivedHmac.toLowerCase()) {
      console.warn('❌ HMAC validation failed.');
      return null;
    }

    // 4) Dešifrovat
    const decrypted = CryptoJS.AES.decrypt(
      { ciphertext: cipherTextRead } as any,
      keys.aesKey,
      {
        iv: ivRead,
        mode: CryptoJS.mode.CBC,
        padding: CryptoJS.pad.Pkcs7
      }
    );

    // 6) Vrátit plaintext
    return decrypted.toString(CryptoJS.enc.Utf8) || null;
  }

  // Hashování hesla pro porovnání na backendu
  HaswPwd(plainpwd: string | null, algorithm: string, salt?: string | null): string {
    try {
      if (!plainpwd || plainpwd === "") {
        return "";
      }
  
      if (!algorithm || algorithm === "") {
        return "";
      }
  
      // Varianta 1: SHA-1
      if (algorithm === "1") {
        return CryptoJS.SHA1(plainpwd).toString().toUpperCase();
      }
  
      // Varianta 2: SHA-256 + sůl
      if (algorithm === "2" && salt && salt !== "") {
        return CryptoJS.SHA256(plainpwd + salt).toString().toUpperCase();
      }
  
      return "";
  
    } catch (e: any) {
      console.error("HaswPwd - error:", e?.message ?? e);
      return "";
    }
  } 
}
