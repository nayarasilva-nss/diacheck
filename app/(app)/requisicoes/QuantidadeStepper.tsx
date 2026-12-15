"use client";

import { useState } from "react";
import { medidaMenor, pareceGramas } from "@/lib/medidas";

function stepFor(unidade: string) {
  return unidade === "kg" || unidade === "L" ? 0.5 : 1;
}

// pt-BR usa vírgula como separador decimal, mas <input type="number">
// só aceita ponto — no teclado numérico do celular, a tecla de vírgula
// simplesmente não digita nada nesse tipo de campo. Um <input type="text">
// com inputMode="decimal" ainda traz o teclado numérico, só que aceitando
// os dois separadores.
function toDisplay(v: number) {
  return String(v).replace(".", ",");
}

function parseDecimal(raw: string): number | null {
  if (!/^\d*[.,]?\d*$/.test(raw)) return null;
  if (raw === "" || raw === "," || raw === ".") return 0;
  const num = Number(raw.replace(",", "."));
  return Number.isFinite(num) ? num : null;
}

/** −/input/+ stepper so adding a quantity on mobile doesn't require
 * tapping into the field and typing — matches native app quantity
 * pickers, with big enough touch targets to use with a thumb. */
export function QuantidadeStepper({
  value,
  unidade,
  onChange,
  name,
  referencia,
}: {
  value: number;
  unidade: string;
  onChange: (value: number) => void;
  /** Set for an uncontrolled field (e.g. inside a plain <form> submit) instead of a controlled one. */
  name?: string;
  /** O pedido (na conferência) ou o enviado (no recebimento): com ele, 100 vezes mais vira aviso de gramas. */
  referencia?: number;
}) {
  const step = stepFor(unidade);
  const [text, setText] = useState(toDisplay(value));
  const [prevValue, setPrevValue] = useState(value);

  // Mantém o campo em sincronia quando o valor muda por fora (os botões
  // −/+, ou o pai resetando o formulário) sem sobrescrever o que a
  // pessoa está digitando no meio de um "0,1" → "0,10". Ajuste durante o
  // render em vez de um efeito — https://react.dev/learn/you-might-not-need-an-effect
  if (value !== prevValue && parseDecimal(text) !== value) {
    setPrevValue(value);
    setText(toDisplay(value));
  } else if (value !== prevValue) {
    setPrevValue(value);
  }

  function round(v: number) {
    return Math.round(v * 1000) / 1000;
  }

  function handleTextChange(raw: string) {
    const parsed = parseDecimal(raw);
    if (parsed === null) return;
    setText(raw);
    onChange(Math.max(0, parsed));
  }

  // 15/12/2026: a balança mostra gramas e o campo é em kg — avisa e oferece a conta feita
  const emGramas = pareceGramas(unidade, value, referencia);
  const corrigido = round(value / 1000);

  return (
    <div>
    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
      <button
        type="button"
        onClick={() => onChange(round(Math.max(0, value - step)))}
        aria-label={`Diminuir quantidade de ${unidade}`}
        style={{
          width: 44,
          height: 44,
          flexShrink: 0,
          borderRadius: 12,
          border: "1px solid var(--border)",
          background: "var(--control)",
          color: "var(--text)",
          fontSize: 22,
          lineHeight: 1,
          cursor: "pointer",
        }}
      >
        −
      </button>
      <input
        type="text"
        inputMode="decimal"
        name={name}
        value={text}
        onChange={(e) => handleTextChange(e.target.value)}
        onBlur={() => setText(toDisplay(value))}
        style={{ width: 56, textAlign: "center", fontSize: 17, fontWeight: 800, flexShrink: 0, padding: "0 4px" }}
      />
      <button
        type="button"
        onClick={() => onChange(round(value + step))}
        aria-label={`Aumentar quantidade de ${unidade}`}
        style={{
          width: 44,
          height: 44,
          flexShrink: 0,
          borderRadius: 12,
          border: "0",
          background: "var(--kenkyo-red-deep)",
          color: "#fff",
          fontSize: 22,
          lineHeight: 1,
          cursor: "pointer",
        }}
      >
        +
      </button>
      <span style={{ fontSize: 12, color: "var(--text-muted)", flexShrink: 0 }}>{unidade}</span>
    </div>
    {emGramas && (
      <div role="alert" style={{ marginTop: 6, fontSize: 13, color: "var(--danger, #b42318)", maxWidth: 260 }}>
        {toDisplay(value)} {unidade}? Parece que está em {medidaMenor(unidade)}.{" "}
        <button type="button" onClick={() => onChange(corrigido)}
          style={{ border: 0, background: "none", padding: 0, color: "inherit", textDecoration: "underline", fontWeight: 700, cursor: "pointer", fontSize: 13 }}>
          Usar {toDisplay(corrigido)} {unidade}
        </button>
      </div>
    )}
    </div>
  );
}
