// public/utils.js
// ===============================
// UTILITÁRIOS - TELEFONE FIXO (BR)
// Formato: (DD)NNNN-NNNN  |  sem espaço
// ===============================

function onlyDigits(value = '') {
  return String(value).replace(/\D/g, '');
}

function formatFixedBR(value) {
  const digits = onlyDigits(value).slice(0, 10); // sempre fixo

  // permite limpar totalmente o campo
  if (digits.length === 0) return '';

  // montagem progressiva (não trava backspace)
  if (digits.length <= 2) return `(${digits}`;
  if (digits.length <= 6) return `(${digits.slice(0, 2)})${digits.slice(2)}`;
  return `(${digits.slice(0, 2)})${digits.slice(2, 6)}-${digits.slice(6)}`;
}

// Máscara para inputs (fixo, limpável)
function applyFixedMask(input) {
  if (!input) return;

  input.autocomplete = 'off';
  input.inputMode = 'numeric';
  input.maxLength = 13; // (99)9999-9999

  input.addEventListener('input', () => {
    input.value = formatFixedBR(input.value);
  });

  // normaliza se vier preenchido
  input.value = formatFixedBR(input.value);
}