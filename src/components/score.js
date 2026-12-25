/**
 * Score financeiro (0 a 1000)
 */
import { scoreEngine } from '../services/score.js';
import { esc } from '../utils/icon.js';

export function renderScoreView(container, user) {
  const { score, tier, factors, tips } = scoreEngine.calculateScore(user.email);

  container.innerHTML = `
    <div id="tab-score">
      <section class="hero">
        <p class="hero-label">${esc(tier.nome)}</p>
        <p class="hero-value">${score}<span class="cents"> de 1000</span></p>
        <span class="meter big"><i style="width:${Math.min(100, score / 10)}%"></i></span>
        <div class="scale"><span>0</span><span style="left:45%">Médio</span><span style="left:65%">Bom</span><span style="left:85%">Excelente</span></div>
        <p class="hero-note">${esc(tier.desc)}</p>
      </section>
      <div class="cols">
        <section class="panel">
          <div class="panel-head"><h2>De onde vêm os pontos</h2></div>
          ${factors
            .map(
              (f) => `
            <div class="factor">
              <span>${esc(f.label)}</span><b>${f.points}<small> de ${f.max}</small></b>
              <span class="meter"><i style="width:${Math.round((f.points / f.max) * 100)}%"></i></span>
            </div>`
            )
            .join('')}
        </section>
        <section class="panel">
          <div class="panel-head"><h2>Como subir</h2></div>
          <ul class="tips">${tips.map((t) => `<li>${esc(t.text)}</li>`).join('')}</ul>
        </section>
      </div>
    </div>
  `;
}
