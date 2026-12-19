/** Draws a picture people can save and post after the reveal. Everything happens on their own device. */
export async function saveSantaCard(santa: string, event: string) {
  const S = 1080;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const g = c.getContext("2d");
  if (!g) throw new Error("This browser cannot make pictures.");
  await Promise.all([document.fonts.load("600 80px Fraunces"), document.fonts.load("600 40px Figtree")]).catch(() => undefined);
  const sky = g.createLinearGradient(0, 0, 0, S);
  for (const [o, col] of [[0, "#141a44"], [0.5, "#34367a"], [0.8, "#8c6aa3"], [1, "#f5ae97"]] as const) sky.addColorStop(o, col);
  g.fillStyle = sky; g.fillRect(0, 0, S, S);
  const dot = (x: number, y: number, r: number, col: string) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  dot(850, 210, 130, "rgba(255,243,214,.12)"); dot(850, 210, 88, "#fff3d6");
  for (let i = 0; i < 90; i++) dot(Math.random() * S, Math.random() * 880, 2 + (i % 4), "rgba(255,255,255,.75)");
  g.fillStyle = "#f1f4fe"; g.beginPath(); g.moveTo(0, 940); g.bezierCurveTo(300, 860, 640, 990, S, 900); g.lineTo(S, S); g.lineTo(0, S); g.fill();
  const text = (t: string, y: number, size: number, font: string, col: string) => {
    let s = size;
    do g.font = `600 ${s}px ${font}`; while (g.measureText(t).width > 920 && (s -= 4) > 24);
    g.fillStyle = col; g.textAlign = "center"; g.fillText(t, S / 2, y);
  };
  text("My Secret Santa was", 500, 52, "Figtree, sans-serif", "#ffffff");
  text(santa, 660, 168, "Fraunces, serif", "#ffd98a");
  text(event, 760, 44, "Figtree, sans-serif", "#ffffff");
  text("Sancognito", 1025, 46, "Fraunces, serif", "#1b2250");
  const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, "image/png"));
  if (!blob) throw new Error("We could not make the picture. Please try again.");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = "my-secret-santa.png"; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
