//prihlasovaci adresa na backend
export const apiUrl = 'http://localhost:4201/measure_backend_API';
export const apiUrlWs = 'ws://localhost:4201/measure_backend_API/'; // --> Proměnná se základním URL na API


export const Mode = Object.freeze({
  MODE_NONE: 0,      //zadny mod,
  MODE_ONLINE: 1,        //rezim stahovani dat v online rezimu,
  MODE_ARCHIV: 2,        //rezim prochazeni archivu,
  MODE_LOCAL_ARCHIV:3   //rezim prochazeni lokalniho archivu,
});

export interface AutoLoginResponse {
  sessionId: string;
  status: string;
}


// Typ pro přihlášeného uživatele a vedlejší parametry
/*export interface User{
    id: number;
    username: string;
    name: string;
    surname: string;
    token: string;
    pwdHash: string;
    stanice: string;
    appVersion: string;
}*/


// Typ pro strukturu uzivatele
export interface User {
    login : String;
    jmeno : String;
    prijmeni : String;    
}

// Typ odpověď při dotaz na veřejný klíč
export interface InitResponse {
  salt: string;   
  iterations: number;
  nonce: string; 
}

// Typ odpověď při přihlášení
export interface LoginResponse {
  ciphertext : string,
  hmac : string;
  iv: string;
}

// Typ desifrovana odpověď při přihlášení
export interface LoginDecryptedResponse {
  success : boolean,
  user : User;
  issuedAt: number;
  sessionId: string;
}

// Typ odpověďi při zadosti o komunikacni sul
export interface ComunicationSaltResponse {
  commSalt: string;
}

// Typ odpověďi vebsocketu pro komunikaci s backendem
export interface CryptedCommonResponse {
  iv: string,
  ciphertext: string,
  hmac: string
}

// Typ pro strukturu uzivatele
export interface User {
    station: string;
    id_user : number;
    login : String;
    jmeno : String;
    prijmeni : String;
    aktivni : number;
    azd : number;
    hesloTabulkaUrUzivatele : string;
    hesloTabulkaUrHesla : string;
    algoritmus : string;
    sul : string;  
}

// Typ pro data pro graf
export interface ChartDataSet {
    label: string;
    date: String;
    unit: string;
    switch : string;
    direction: string;
    pmax: number;
    energy: number;
    duration: number;
    fill: false | 'origin' | 'start' | 'end';
    backgroundColor: string | string[];
    borderColor: string | string[];
    borderWidth: number;
    pointHoverRadius: number;
    pointRadius: number;  
    stepped?: boolean | 'before' | 'after' | 'middle'; 
    labels?: number[]; 
    data: number[];        
}


export interface Measurement {
  id: number;
  date: Date;
  station: string;
  switch: number;
  unit: string;
  direction: string;
  pmax: number;
  energy: number;
  duration: number;
  data: { x: number; y: number }[];
}


