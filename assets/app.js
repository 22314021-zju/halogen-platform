(function(){
  const $ = (id)=>document.getElementById(id);
  const uniq = (arr)=>Array.from(new Set(arr));
  const by = (arr,key)=>{
    const m=new Map();
    for(const r of arr){ const k=r[key]; if(!m.has(k)) m.set(k,[]); m.get(k).push(r); }
    return m;
  };
  const mean = (xs)=>{
    xs = xs.map(Number).filter(v=>Number.isFinite(v));
    if(!xs.length) return null;
    return xs.reduce((a,b)=>a+b,0)/xs.length;
  };

  function toCSV(rows){
    if(!rows.length) return "";
    const header = Object.keys(rows[0]).join(',');
    const body = rows.map(r=>Object.values(r).map(v=>(v===null||v===undefined)?'':String(v).replaceAll(',', ';')).join(',')).join('\n');
    return header+'\n'+body+'\n';
  }
  function downloadText(filename, text){
    const blob = new Blob([text], {type:'text/plain;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    URL.revokeObjectURL(url);
  }

  // Shared nav active
  function activateNav(){
    const page = document.body.dataset.page || '';
    document.querySelectorAll('.tab').forEach(a=>{
      a.classList.toggle('active', a.dataset.page===page);
    });
    const badge = $('badge');
    if(badge && window.RECORDS) badge.textContent = `Records: ${window.RECORDS.length} · Unit: Gg/yr · 1980–2025`;
  }

  function initHome(){
    const R = window.RECORDS || [];
    const gases = uniq(R.map(r=>r.gas)).sort();
    const regions = uniq(R.map(r=>r.region)).sort();
    const studies = uniq(R.map(r=>r.study)).sort();
    const years = uniq(R.map(r=>r.year)).sort((a,b)=>a-b);
    if($('k_n')) $('k_n').textContent = String(R.length);
    if($('k_g')) $('k_g').textContent = String(gases.length);
    if($('k_r')) $('k_r').textContent = String(regions.length);
    if($('k_s')) $('k_s').textContent = String(studies.length);
    if($('k_y')) $('k_y').textContent = years.length ? `${years[0]}–${years[years.length-1]}` : '—';

    $('exportAllJson')?.addEventListener('click', ()=>downloadText('records_all_1980_2025_Ggyr.json', JSON.stringify({records:R}, null, 2)));
    $('exportAllCsv')?.addEventListener('click', ()=>downloadText('records_all_1980_2025_Ggyr.csv', toCSV(R)));
  }

  function fillSelect(sel, vals, placeholder=null){
    sel.innerHTML='';
    if(placeholder!==null){
      const o=document.createElement('option'); o.value=''; o.textContent=placeholder; sel.appendChild(o);
    }
    vals.forEach(v=>{
      const o=document.createElement('option'); o.value=v; o.textContent=v; sel.appendChild(o);
    });
  }

  function initDashboard(){
    const R = window.RECORDS || [];
    const gases = uniq(R.map(r=>r.gas)).sort();
    const regions = uniq(R.map(r=>r.region)).sort();

    fillSelect($('gas'), gases);
    fillSelect($('region'), regions);
    $('mode').value = 'single';
    $('band').value = 'on';

    function updateStudyOptions(){
      const gas=$('gas').value, region=$('region').value;
      const ss=uniq(R.filter(r=>r.gas===gas && r.region===region).map(r=>r.study)).sort();
      fillSelect($('study'), ss);
    }

    function filteredRows(){
      const gas=$('gas').value, region=$('region').value, mode=$('mode').value;
      if(mode==='single'){
        const st=$('study').value;
        return R.filter(r=>r.gas===gas && r.region===region && r.study===st).sort((a,b)=>a.year-b.year);
      }
      return R.filter(r=>r.gas===gas && r.region===region).sort((a,b)=>a.year-b.year);
    }

    function syncUI(){
      $('studyBlock').style.display = ($('mode').value==='single') ? 'block' : 'none';
    }

    function makeTrendPlot(){
      const mode=$('mode').value;
      const gas=$('gas').value, region=$('region').value;
      const bandOn = $('band').value==='on';
      let traces=[], title='';

      if(mode==='single'){
        const st=$('study').value;
        const rows=filteredRows();
        title = rows.length ? `${gas} · ${region} · ${st} · ${rows[0].year}–${rows[rows.length-1].year}` : `${gas} · ${region} · ${st} · 无数据`;
        const x=rows.map(r=>r.year), y=rows.map(r=>r.value);

        if(bandOn){
          const hasBand = rows.some(r=>r.lower!=null && r.upper!=null);
          if(hasBand){
            const hi=rows.map(r=>r.upper), lo=rows.map(r=>r.lower);
            traces.push({x, y:hi, mode:'lines', line:{width:0}, hoverinfo:'skip', showlegend:false, name:'upper'});
            traces.push({x, y:lo, mode:'lines', line:{width:0}, fill:'tonexty', fillcolor:'rgba(125,211,252,0.18)',
                         hoverinfo:'skip', showlegend:false, name:'lower'});
          }
        }
        traces.push({x, y, mode:'lines+markers', name:'value',
          hovertemplate:'Year=%{x}<br>value=%{y:.3f} Gg/yr<extra></extra>'});
      } else {
        const rows=filteredRows();
        if(!rows.length){
          title = `${gas} · ${region} · 多研究对比 · 无数据`;
        } else {
          title = `${gas} · ${region} · 多研究对比 · ${Math.min(...rows.map(r=>r.year))}–${Math.max(...rows.map(r=>r.year))}`;
        }
        const grouped=by(rows,'study');
        for(const [st, rr] of grouped.entries()){
          rr.sort((a,b)=>a.year-b.year);
          traces.push({x:rr.map(r=>r.year), y:rr.map(r=>r.value), mode:'lines+markers', name:st,
            hovertemplate:'Year=%{x}<br>value=%{y:.3f} Gg/yr<extra></extra>'});
        }
      }

      $('sub').textContent = title;
      const layout={
        margin:{l:70,r:20,t:10,b:55},
        xaxis:{title:'Year', dtick:5},
        yaxis:{title:'Emission (Gg/yr)'},
        paper_bgcolor:'rgba(0,0,0,0)',
        plot_bgcolor:'rgba(0,0,0,0)',
        font:{color:'rgba(255,255,255,0.85)'},
        legend:{orientation:'h', y:1.12, x:0}
      };
      Plotly.newPlot('trend', traces, layout, {responsive:true, displaylogo:false});
    }

    function makeRegionalBars(){
      const gas=$('gas').value;
      const years=uniq(R.filter(r=>r.gas===gas).map(r=>r.year)).sort((a,b)=>a-b);
      const year = years.length ? years[years.length-1] : null;
      if(!year){
        $('sub2').textContent = `${gas} · 无年份数据`;
        Plotly.newPlot('bars', [], {margin:{l:70,r:20,t:10,b:70},
          paper_bgcolor:'rgba(0,0,0,0)', plot_bgcolor:'rgba(0,0,0,0)'}, {responsive:true, displaylogo:false});
        return;
      }
      const rows=R.filter(r=>r.gas===gas && r.year===year);
      const regs=uniq(rows.map(r=>r.region)).sort();
      const pairs = regs.map(reg=>{
        const xs=rows.filter(r=>r.region===reg).map(r=>r.value).filter(v=>v!=null);
        const v=mean(xs);
        return v==null?null:{region:reg,value:v};
      }).filter(Boolean).sort((a,b)=>b.value-a.value).slice(0,30);

      $('sub2').textContent = `${gas} · ${year} · 区域对比（各研究平均，Top 30）`;

      const trace={x:pairs.map(d=>d.region), y:pairs.map(d=>d.value), type:'bar',
        hovertemplate:'%{x}<br>value=%{y:.3f} Gg/yr<extra></extra>'};
      const layout={
        margin:{l:70,r:20,t:10,b:110},
        xaxis:{title:'Region', tickangle:-35},
        yaxis:{title:'Emission (Gg/yr)'},
        paper_bgcolor:'rgba(0,0,0,0)',
        plot_bgcolor:'rgba(0,0,0,0)',
        font:{color:'rgba(255,255,255,0.85)'}
      };
      Plotly.newPlot('bars', [trace], layout, {responsive:true, displaylogo:false});
    }

    function renderAll(){
      syncUI();
      if($('mode').value==='single'){
        updateStudyOptions();
        if(!$('study').value && $('study').options.length) $('study').value = $('study').options[0].value;
      }
      makeTrendPlot();
      makeRegionalBars();
    }

    // downloads
    $('exportFilteredJson').addEventListener('click', ()=>{
      const rows=filteredRows();
      downloadText(`export_filtered_${$('gas').value}_${$('region').value}.json`, JSON.stringify(rows, null, 2));
    });
    $('exportFilteredCsv').addEventListener('click', ()=>{
      const rows=filteredRows();
      downloadText(`export_filtered_${$('gas').value}_${$('region').value}.csv`, toCSV(rows));
    });
    $('exportAllJson').addEventListener('click', ()=>downloadText('records_all_1980_2025_Ggyr.json', JSON.stringify({records:R}, null, 2)));
    $('exportAllCsv').addEventListener('click', ()=>downloadText('records_all_1980_2025_Ggyr.csv', toCSV(R)));

    // events
    $('gas').addEventListener('change', renderAll);
    $('region').addEventListener('change', renderAll);
    $('mode').addEventListener('change', renderAll);
    $('study').addEventListener('change', renderAll);
    $('band').addEventListener('change', renderAll);

    updateStudyOptions();
    renderAll();
  }

  function initExplorer(){
    const R = window.RECORDS || [];
    const gases = uniq(R.map(r=>r.gas)).sort();
    const regions = uniq(R.map(r=>r.region)).sort();
    const studies = uniq(R.map(r=>r.study)).sort();
    const years = uniq(R.map(r=>r.year)).sort((a,b)=>a-b);

    fillSelect($('e_gas'), gases, '（全部）');
    fillSelect($('e_region'), regions, '（全部）');
    fillSelect($('e_study'), studies, '（全部）');
    fillSelect($('e_year'), years.map(String), '（全部）');

    function getRows(){
      const gas=$('e_gas').value, region=$('e_region').value, st=$('e_study').value, yr=$('e_year').value;
      return R.filter(r =>
        (!gas || r.gas===gas) &&
        (!region || r.region===region) &&
        (!st || r.study===st) &&
        (!yr || String(r.year)===yr)
      ).sort((a,b)=>(a.gas||'').localeCompare(b.gas||'') || (a.region||'').localeCompare(b.region||'') || (a.year-b.year));
    }

    function renderTable(){
      const rows=getRows();
      $('e_count').textContent = `${rows.length} records`;
      const cols=['gas','region','study','year','value','lower','upper','unit'];
      const thead = '<thead><tr>'+cols.map(c=>`<th>${c}</th>`).join('')+'</tr></thead>';
      const body = rows.slice(0,500).map(r=>'<tr>'+cols.map(c=>`<td>${(r[c]===null||r[c]===undefined)?'':r[c]}</td>`).join('')+'</tr>').join('');
      $('tbl').innerHTML = thead + '<tbody>' + body + '</tbody>';
      window.__EXP_ROWS = rows;
    }

    ['e_gas','e_region','e_study','e_year'].forEach(id=>$(id).addEventListener('change', renderTable));
    $('exportCsv').addEventListener('click', ()=>{
      const rows=window.__EXP_ROWS || getRows();
      downloadText('explorer_export.csv', toCSV(rows));
    });
    $('exportJson').addEventListener('click', ()=>{
      const rows=window.__EXP_ROWS || getRows();
      downloadText('explorer_export.json', JSON.stringify(rows, null, 2));
    });

    renderTable();
  }

  function initRegister(){
    // Simple local-only record draft (no server)
    const form = $('regForm');
    const msg = $('regMsg');
    if(!form) return;

    const fields = ['gas','region','study','year','value','lower','upper'];
    form.addEventListener('submit', (e)=>{
      e.preventDefault();
      const rec = {};
      fields.forEach(f=>{
        const v = $(f).value.trim();
        if(v===''){ rec[f]=null; return; }
        if(['year'].includes(f)) rec[f]=Number(v);
        else if(['value','lower','upper'].includes(f)) rec[f]=Number(v);
        else rec[f]=v;
      });
      rec.unit='Gg/yr';
      rec.created_at = new Date().toISOString();

      const key='halogen_records_drafts';
      const arr = JSON.parse(localStorage.getItem(key) || '[]');
      arr.push(rec);
      localStorage.setItem(key, JSON.stringify(arr));
      msg.textContent = '已保存到本机浏览器 localStorage（仅本地草稿，不会自动进入主数据库）。';
      form.reset();
    });

    $('downloadDrafts').addEventListener('click', ()=>{
      const key='halogen_records_drafts';
      const arr = JSON.parse(localStorage.getItem(key) || '[]');
      downloadText('draft_records_local.json', JSON.stringify(arr, null, 2));
    });

    $('clearDrafts').addEventListener('click', ()=>{
      localStorage.removeItem('halogen_records_drafts');
      msg.textContent = '已清空本机草稿。';
    });
  }

  function initAbout(){
    // nothing special
  }

  window.addEventListener('DOMContentLoaded', ()=>{
    activateNav();
    const page = document.body.dataset.page || '';
    if(page==='home') initHome();
    if(page==='dashboard') initDashboard();
    if(page==='explorer') initExplorer();
    if(page==='register') initRegister();
    if(page==='about') initAbout();
  });
})();
