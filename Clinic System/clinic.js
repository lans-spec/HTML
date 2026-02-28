 // Import the functions you need from the SDKs you need
  import { initializeApp } from "https://www.gstatic.com/firebasejs/12.10.0/firebase-app.js";
  import { getAnalytics } from "https://www.gstatic.com/firebasejs/12.10.0/firebase-analytics.js";
  // TODO: Add SDKs for Firebase products that you want to use
  // https://firebase.google.com/docs/web/setup#available-libraries

  // Your web app's Firebase configuration
  // For Firebase JS SDK v7.20.0 and later, measurementId is optional
  const firebaseConfig = {
    apiKey: "AIzaSyDrRb_zVx-mISamzy6v7dWETpon2OlIr28",
    authDomain: "clinic-system-1b33b.firebaseapp.com",
    projectId: "clinic-system-1b33b",
    storageBucket: "clinic-system-1b33b.firebasestorage.app",
    messagingSenderId: "150614525563",
    appId: "1:150614525563:web:bafd2de51e69bc589a04de",
    measurementId: "G-3GYDH7EKFN"
  };

  // Initialize Firebase
  const app = initializeApp(firebaseConfig);
  const analytics = getAnalytics(app);