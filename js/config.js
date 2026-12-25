// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyCNWOdjnfizx_waR76bn2MrxQPoFAQQ4N0",
  authDomain: "mi-estante-17b2d.firebaseapp.com",
  projectId: "mi-estante-17b2d",
  storageBucket: "mi-estante-17b2d.firebasestorage.app",
  messagingSenderId: "1079683933612",
  appId: "1:1079683933612:web:4f4576346e7826b2904609",
  measurementId: "G-37VCBJ5C9T"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);
// Qué campos se copian cuando eliges un resultado del buscador.
// Borra de la lista los que prefieras escribir tú.
export const camposDelBuscador = ['titulo', 'autor', 'genero', 'caratula', 'paginas'];

// Opciones que se sugieren al escribir la plataforma.
export const plataformas = ['PS5', 'PS4', 'Nintendo Switch', 'Nintendo Switch 2', 'Xbox Series', 'PC', 'Mac', 'iPhone', 'iPad', 'Retro'];
