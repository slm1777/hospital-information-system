const PAGE_WIDTH = 612;
const PAGE_HEIGHT = 792;
const MARGIN = 54;
const LINE_HEIGHT = 16;

function sanitize(value: string) {
  return value.replace(/[^\x20-\x7E]/g, "?").replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

function wrap(text: string, width = 85) {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (next.length > width && current) {
      lines.push(current);
      current = word;
    } else {
      current = next;
    }
  }
  if (current) {
    lines.push(current);
  }
  return lines.length > 0 ? lines : [""];
}

export function buildPayslipPdf(blocks: { heading?: string; text: string }[]) {
  const lines: { size: number; text: string }[] = [];
  for (const block of blocks) {
    if (block.heading) {
      lines.push({ size: 13, text: block.heading });
    }
    for (const piece of wrap(block.text)) {
      lines.push({ size: 11, text: piece });
    }
    lines.push({ size: 11, text: "" });
  }
  const perPage = Math.floor((PAGE_HEIGHT - MARGIN * 2) / LINE_HEIGHT);
  const pages: { size: number; text: string }[][] = [];
  for (let index = 0; index < lines.length; index += perPage) {
    pages.push(lines.slice(index, index + perPage));
  }
  if (pages.length === 0) {
    pages.push([]);
  }

  const pageIds: number[] = [];
  const contentIds: number[] = [];
  let nextId = 4;
  for (let index = 0; index < pages.length; index += 1) {
    pageIds.push(nextId);
    nextId += 1;
    contentIds.push(nextId);
    nextId += 1;
  }

  const streams = pages.map((page) => {
    let y = PAGE_HEIGHT - MARGIN;
    const commands = ["BT"];
    let size = 0;
    for (const line of page) {
      if (line.size !== size) {
        commands.push(`/F1 ${line.size} Tf`);
        size = line.size;
      }
      commands.push(`1 0 0 1 ${MARGIN} ${y} Tm (${sanitize(line.text)}) Tj`);
      y -= LINE_HEIGHT;
    }
    commands.push("ET");
    return commands.join("\n");
  });

  const objects: { id: number; body: string }[] = [
    { id: 1, body: "<< /Type /Catalog /Pages 2 0 R >>" },
    {
      id: 2,
      body: `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pages.length} >>`,
    },
    { id: 3, body: "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>" },
  ];
  pages.forEach((_, index) => {
    const stream = streams[index] ?? "";
    objects.push({
      id: contentIds[index] ?? 0,
      body: `<< /Length ${Buffer.byteLength(stream, "latin1")} >>\nstream\n${stream}\nendstream`,
    });
    objects.push({
      id: pageIds[index] ?? 0,
      body: `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] /Contents ${contentIds[index]} 0 R /Resources << /Font << /F1 3 0 R >> >> >>`,
    });
  });
  objects.sort((left, right) => left.id - right.id);

  let output = "%PDF-1.4\n";
  const offsets = [0];
  for (const object of objects) {
    offsets[object.id] = Buffer.byteLength(output, "latin1");
    output += `${object.id} 0 obj\n${object.body}\nendobj\n`;
  }
  const xref = Buffer.byteLength(output, "latin1");
  output += `xref\n0 ${objects.length + 1}\n`;
  output += "0000000000 65535 f \n";
  for (let id = 1; id <= objects.length; id += 1) {
    output += `${String(offsets[id]).padStart(10, "0")} 00000 n \n`;
  }
  output += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(output, "latin1");
}
