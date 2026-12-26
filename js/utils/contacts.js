export function normalizePhoneBR(v = '') {
  let d = String(v || '').replace(/\D/g, '');
  if (!d) return '';
  if (d.length >= 12 && d.startsWith('55')) d = d.slice(2);
  else if (d.length >= 13 && d.startsWith('55')) d = d.slice(2);
  return d.slice(0, 11);
}

export function formatPhoneDisplay(v = '') {
  const d = normalizePhoneBR(v);
  if (!d) return '';
  if (d.length <= 10) return d.replace(/(\d{2})(\d{4})(\d{0,4})/, '($1) $2-$3').trim();
  return d.replace(/(\d{2})(\d{5})(\d{0,4})/, '($1) $2-$3').trim();
}

export function isContactPickerSupported() {
  return typeof navigator !== 'undefined' && 'contacts' in navigator && 'select' in navigator.contacts;
}

export async function pickContactsFromDevice() {
  if (!isContactPickerSupported()) {
    throw new Error('Seleção de contatos do dispositivo não é suportada neste navegador. Use arquivo .vcf ou .csv.');
  }
  const props = ['name', 'tel'];
  const picked = await navigator.contacts.select(props, { multiple: true });
  return (picked || []).map(c => {
    const rawName = c.name;
    const name = Array.isArray(rawName) ? (rawName[0] || '') : String(rawName || '');
    const rawTel = c.tel;
    const phone = Array.isArray(rawTel) ? String(rawTel[0] || '') : String(rawTel || '');
    return { name: name.trim(), phone: phone.trim() };
  }).filter(x => x.name || x.phone);
}

export function parseVCard(text = '') {
  const out = [];
  const cards = String(text).split(/END:VCARD/i);
  for (const card of cards) {
    if (!/BEGIN:VCARD/i.test(card)) continue;
    const lines = card.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    let name = '';
    const phones = [];
    for (const line of lines) {
      if (/^FN[;:]/i.test(line)) {
        const idx = line.indexOf(':');
        if (idx >= 0) name = line.slice(idx + 1).trim();
      } else if (!name && /^N[;:]/i.test(line)) {
        const idx = line.indexOf(':');
        if (idx >= 0) {
          name = line.slice(idx + 1).split(';').filter(Boolean).reverse().join(' ').trim();
        }
      } else if (/^TEL[;:]/i.test(line)) {
        const idx = line.indexOf(':');
        if (idx >= 0) phones.push(line.slice(idx + 1).trim());
      }
    }
    if (!phones.length) {
      if (name) out.push({ name, phone: '' });
    } else {
      for (const p of phones) out.push({ name, phone: p });
    }
  }
  return out;
}

function splitCsvLine(line, delimiter) {
  const res = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') { cur += '"'; i++; }
      else inQuotes = !inQuotes;
    } else if (ch === delimiter && !inQuotes) {
      res.push(cur); cur = '';
    } else {
      cur += ch;
    }
  }
  res.push(cur);
  return res.map(s => s.trim());
}

export function parseCSV(text = '') {
  const lines = String(text).split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  if (!lines.length) return [];

  const delimiter = (lines[0].includes(';') && !lines[0].includes(',')) ? ';' : ',';
  const header = splitCsvLine(lines[0], delimiter).map(h => h.toLowerCase());
  let startIdx = 1;
  let nameIdx = 0;
  let phoneIdx = 1;

  const nameKeys = ['nome', 'name', 'cliente', 'contato'];
  const phoneKeys = ['telefone', 'phone', 'tel', 'celular', 'whatsapp', 'fone'];
  const hasHeader = header.some(h => nameKeys.includes(h) || phoneKeys.includes(h));

  if (hasHeader) {
    const ni = header.findIndex(h => nameKeys.includes(h));
    const pi = header.findIndex(h => phoneKeys.includes(h));
    nameIdx = ni >= 0 ? ni : 0;
    phoneIdx = pi >= 0 ? pi : 1;
  } else {
    startIdx = 0;
  }

  const out = [];
  for (let i = startIdx; i < lines.length; i++) {
    const cols = splitCsvLine(lines[i], delimiter);
    const name = cols[nameIdx] || '';
    const phone = cols[phoneIdx] || '';
    if (name || phone) out.push({ name, phone });
  }
  return out;
}

export function parseManualContacts(text = '') {
  return String(text).split(/\r?\n/).map(l => l.trim()).filter(Boolean).map(line => {
    const parts = line.split(/[;,\t]/).map(s => s.trim()).filter(Boolean);
    if (parts.length === 1) return { name: parts[0], phone: '' };
    const phonePart = parts.find(p => /\d{8,}/.test(p.replace(/\D/g, ''))) || parts[1] || '';
    const namePart = parts.find(p => p !== phonePart) || parts[0] || '';
    return { name: namePart, phone: phonePart };
  });
}