// src/app/page.jsx
import LoginPage from './login/page'; // Dia manggil file login kamu

export default function Home() {
  return (
    <main>
      <LoginPage />
    </main>
  );
}