import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyC30Bk6oujj0CNP4IXn58UcNcBIrjKQeXI",
  authDomain: "central-investigacao-ajr.firebaseapp.com",
  projectId: "central-investigacao-ajr",
  storageBucket: "central-investigacao-ajr.firebasestorage.app",
  messagingSenderId: "193908399376",
  appId: "1:193908399376:web:91f7bb3a01189ea14f9995"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);