const dataHora = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});

const hora = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit" });

/** Ex.: "30/12, 14:38". */
export function formatarDataHora(iso: string): string {
  return dataHora.format(new Date(iso));
}

/** Ex.: "agora", "há 12 min", "há 3 h", "ontem às 09:10", "28/12, 09:10". */
export function formatarHaQuantoTempo(iso: string, agora: number = Date.now()): string {
  const data = new Date(iso);
  const minutos = Math.floor((agora - data.getTime()) / 60_000);
  if (minutos < 1) return "agora";
  if (minutos < 60) return `há ${minutos} min`;
  const horas = Math.floor(minutos / 60);
  if (horas < 24) return `há ${horas} h`;
  if (horas < 48) return `ontem às ${hora.format(data)}`;
  return formatarDataHora(iso);
}

export function formatarQuantidade(quantidade: number, unidadeMedida: string): string {
  return `${quantidade} × ${unidadeMedida}`;
}
