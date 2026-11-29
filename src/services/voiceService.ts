import { getCurrentLocation } from "./locationService";

export async function iniciarChamadas() {
  // Obter localização GPS
  const location = await getCurrentLocation();

  // Enviar pedido ao backend
  const resposta = await fetch("http://localhost:3000/api/voice/alert", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      latitude: location.latitude,
      longitude: location.longitude,
    }),
  });

  const resultado = await resposta.json();

  if (!resposta.ok) {
    throw new Error(resultado.mensagem || "Não foi possível iniciar as chamadas.");
  }

  return resultado;
}
