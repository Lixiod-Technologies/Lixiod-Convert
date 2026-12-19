(function(){
  "use strict";

  var TARGETS = {
    png:  {cat:'image', to:['jpg','webp','svg','pdf']},
    jpg:  {cat:'image', to:['png','webp','svg','pdf']},
    jpeg: {cat:'image', to:['png','webp','svg','pdf']},
    webp: {cat:'image', to:['png','jpg','svg','pdf']},
    gif:  {cat:'image', to:['png','jpg','webp','pdf']},
    bmp:  {cat:'image', to:['png','jpg','webp','pdf']},
    svg:  {cat:'image', to:['png','jpg','webp','pdf']},

    pdf:  {cat:'pdf', to:['png','txt']},

    txt:  {cat:'text', to:['md','html','pdf']},
    md:   {cat:'text', to:['html','txt','pdf']},
    html: {cat:'text', to:['txt','md','pdf']},
    htm:  {cat:'text', to:['txt','md','pdf']},
    docx: {cat:'docx', to:['txt','html','md']},

    json: {cat:'data', to:['csv','xlsx','txt']},
    csv:  {cat:'data', to:['json','xlsx','txt']},
    xlsx: {cat:'data', to:['csv','json']},
    xls:  {cat:'data', to:['csv','json']},

    mp3:  {cat:'audio', to:['wav','ogg','m4a']},
    wav:  {cat:'audio', to:['mp3','ogg']},
    ogg:  {cat:'audio', to:['mp3','wav']},
    m4a:  {cat:'audio', to:['mp3','wav']},
    aac:  {cat:'audio', to:['mp3','wav']},
    flac: {cat:'audio', to:['mp3','wav']},

    mp4:  {cat:'video', to:['webm','mp3','gif']},
    webm: {cat:'video', to:['mp4','mp3','gif']},
    mov:  {cat:'video', to:['mp4','webm','mp3']},
    mkv:  {cat:'video', to:['mp4','webm','mp3']},
    avi:  {cat:'video', to:['mp4','webm','mp3']}
  };

  var MIME = {
    png:'image/png', jpg:'image/jpeg', jpeg:'image/jpeg', webp:'image/webp',
    svg:'image/svg+xml', gif:'image/gif', bmp:'image/bmp', pdf:'application/pdf',
    txt:'text/plain', md:'text/markdown', html:'text/html', htm:'text/html',
    json:'application/json', csv:'text/csv',
    xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    mp3:'audio/mpeg', wav:'audio/wav', ogg:'audio/ogg', m4a:'audio/mp4', aac:'audio/aac', flac:'audio/flac',
    mp4:'video/mp4', webm:'video/webm'
  };

  var dock=document.getElementById('dock'),
      fileInput=document.getElementById('fileInput'),
      stepUpload=document.getElementById('stepUpload'),
      stepChoose=document.getElementById('stepChoose'),
      stepProgress=document.getElementById('stepProgress'),
      stepDone=document.getElementById('stepDone'),
      fName=document.getElementById('fName'),
      fMeta=document.getElementById('fMeta'),
      clearBtn=document.getElementById('clearBtn'),
      formats=document.getElementById('formats'),
      convertBtn=document.getElementById('convertBtn'),
      progBar=document.getElementById('progBar'),
      progText=document.getElementById('progText'),
      progPct=document.getElementById('progPct'),
      errBox=document.getElementById('errBox'),
      rName=document.getElementById('rName'),
      dlBtn=document.getElementById('dlBtn'),
      againBtn=document.getElementById('againBtn');

  var state={file:null, ext:null, target:null, resultBlob:null, resultName:null};

  function fmtSize(b){
    if(b<1024) return b+' o';
    if(b<1024*1024) return (b/1024).toFixed(1)+' Ko';
    return (b/1024/1024).toFixed(2)+' Mo';
  }
  function extOf(name){
    var m=/\.([a-z0-9]+)$/i.exec(name||'');
    return m?m[1].toLowerCase():'';
  }
  function baseName(name){ return name.replace(/\.[a-z0-9]+$/i,''); }

  function showStep(step){
    [stepUpload,stepChoose,stepProgress,stepDone].forEach(function(s){ s.classList.add('hidden'); });
    step.classList.remove('hidden');
  }

  dock.addEventListener('click', function(){ fileInput.click(); });
  dock.addEventListener('dragover', function(e){ e.preventDefault(); dock.classList.add('drag'); });
  dock.addEventListener('dragleave', function(){ dock.classList.remove('drag'); });
  dock.addEventListener('drop', function(e){
    e.preventDefault(); dock.classList.remove('drag');
    if(e.dataTransfer.files && e.dataTransfer.files[0]) loadFile(e.dataTransfer.files[0]);
  });
  fileInput.addEventListener('change', function(){
    if(fileInput.files[0]) loadFile(fileInput.files[0]);
  });
  clearBtn.addEventListener('click', reset);
  againBtn.addEventListener('click', reset);

  function reset(){
    state={file:null, ext:null, target:null, resultBlob:null, resultName:null};
    fileInput.value='';
    hideError();
    showStep(stepUpload);
  }

  function loadFile(file){
    hideError();
    state.file=file;
    state.ext=extOf(file.name);
    state.target=null;
    fName.textContent=file.name;
    fMeta.textContent=(state.ext?state.ext.toUpperCase():'?')+' · '+fmtSize(file.size);
    buildFormats();
    showStep(stepChoose);
  }

  function buildFormats(){
    formats.innerHTML='';
    convertBtn.disabled=true;
    var conf=TARGETS[state.ext];
    if(!conf){
      formats.innerHTML='<div style="font-size:13px;color:var(--error);">Format .'+state.ext+' non reconnu.</div>';
      return;
    }
    conf.to.forEach(function(ext){
      var b=document.createElement('button');
      b.type='button';
      b.className='fmt';
      b.textContent='.'+ext;
      b.addEventListener('click', function(){
        Array.prototype.forEach.call(formats.children, function(el){el.classList.remove('sel');});
        b.classList.add('sel');
        state.target=ext;
        convertBtn.disabled=false;
      });
      formats.appendChild(b);
    });
  }

  convertBtn.addEventListener('click', runConversion);

  var loaded={};
  function loadScript(src){
    if(loaded[src]) return loaded[src];
    loaded[src]=new Promise(function(resolve,reject){
      var s=document.createElement('script');
      s.src=src; s.async=true;
      s.onload=resolve;
      s.onerror=function(){reject(new Error('Impossible de charger une ressource nécessaire'));};
      document.head.appendChild(s);
    });
    return loaded[src];
  }

  function showProgress(pct,label){
    showStep(stepProgress);
    progBar.style.width=pct+'%';
    progPct.textContent=pct+'%';
    if(label) progText.textContent=label;
  }
  function hideError(){ errBox.classList.add('hidden'); errBox.textContent=''; }
  function showError(msg){
    showStep(stepChoose);
    errBox.textContent=msg;
    errBox.classList.remove('hidden');
  }
  function showDone(blob,name){
    state.resultBlob=blob; state.resultName=name;
    rName.textContent=name;
    showStep(stepDone);
  }
  dlBtn.addEventListener('click', function(){
    if(!state.resultBlob) return;
    var url=URL.createObjectURL(state.resultBlob);
    var a=document.createElement('a');
    a.href=url; a.download=state.resultName;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function(){URL.revokeObjectURL(url);},4000);
  });

  function runConversion(){
    hideError();
    if(!state.file || !state.target) return;
    showProgress(5,'Préparation…');

    var conf=TARGETS[state.ext];
    var done=function(blob,name){ showDone(blob,name); };
    var fail=function(err){ console.error(err); showError('Échec de la conversion : '+(err&&err.message?err.message:err)); };

    try{
      if(conf.cat==='image') convertImage(done,fail);
      else if(conf.cat==='pdf') convertFromPdf(done,fail);
      else if(state.target==='pdf') convertToPdf(done,fail);
      else if(conf.cat==='text') convertText(done,fail);
      else if(conf.cat==='docx') convertDocx(done,fail);
      else if(conf.cat==='data') convertData(done,fail);
      else if(conf.cat==='audio' || conf.cat==='video') convertMedia(done,fail);
      else fail(new Error('type non géré'));
    }catch(err){ fail(err); }
  }

  function loadImageEl(file){
    return new Promise(function(resolve,reject){
      var url=URL.createObjectURL(file);
      var img=new Image();
      img.onload=function(){ resolve(img); };
      img.onerror=function(){ reject(new Error('image illisible')); };
      img.src=url;
    });
  }

  function convertImage(done,fail){
    showProgress(20,'Décodage de l\'image…');
    loadImageEl(state.file).then(function(img){
      var canvas=document.createElement('canvas');
      canvas.width=img.naturalWidth||img.width;
      canvas.height=img.naturalHeight||img.height;
      var ctx=canvas.getContext('2d');
      if(state.target!=='png'){ ctx.fillStyle='#fff'; ctx.fillRect(0,0,canvas.width,canvas.height); }
      ctx.drawImage(img,0,0);
      showProgress(60,'Encodage…');

      if(state.target==='svg'){
        var dataUrl=canvas.toDataURL('image/png');
        var svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+canvas.width+'" height="'+canvas.height+'" viewBox="0 0 '+canvas.width+' '+canvas.height+'">'+
                '<image width="'+canvas.width+'" height="'+canvas.height+'" href="'+dataUrl+'"/></svg>';
        var blob=new Blob([svg],{type:'image/svg+xml'});
        showProgress(100,'Terminé');
        done(blob, baseName(state.file.name)+'.svg');
        return;
      }
      if(state.target==='pdf'){ convertImageToPdfCanvas(canvas, done, fail); return; }

      var mime = state.target==='jpg' ? 'image/jpeg' : MIME[state.target];
      canvas.toBlob(function(blob){
        if(!blob){ fail(new Error('encodage '+state.target+' non supporté par ce navigateur')); return; }
        showProgress(100,'Terminé');
        done(blob, baseName(state.file.name)+'.'+state.target);
      }, mime, 0.92);
    }).catch(fail);
  }

  function ensureJsPDF(){
    if(window.jspdf && window.jspdf.jsPDF) return Promise.resolve();
    showProgress(10,'Chargement du moteur…');
    return loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');
  }

  function convertImageToPdfCanvas(canvas, done, fail){
    ensureJsPDF().then(function(){
      showProgress(80,'Composition du PDF…');
      var JsPDFCtor=window.jspdf.jsPDF;
      var w=canvas.width, h=canvas.height;
      var orientation = w>h ? 'l':'p';
      var pdf=new JsPDFCtor({orientation:orientation, unit:'pt', format:[w,h]});
      pdf.addImage(canvas.toDataURL('image/jpeg',0.92),'JPEG',0,0,w,h);
      var blob=pdf.output('blob');
      showProgress(100,'Terminé');
      done(blob, baseName(state.file.name)+'.pdf');
    }).catch(fail);
  }

  function convertToPdf(done,fail){
    var reader=new FileReader();
    reader.onload=function(){
      var raw=String(reader.result);
      var text = state.ext==='html'||state.ext==='htm' ? stripHtml(raw) : raw;
      ensureJsPDF().then(function(){
        showProgress(70,'Mise en page…');
        var JsPDFCtor=window.jspdf.jsPDF;
        var pdf=new JsPDFCtor({unit:'pt', format:'a4'});
        var margin=48, maxWidth=595-margin*2, y=margin, lineHeight=15;
        pdf.setFont('helvetica'); pdf.setFontSize(11);
        var lines=pdf.splitTextToSize(text, maxWidth);
        lines.forEach(function(line){
          if(y> 842-margin){ pdf.addPage(); y=margin; }
          pdf.text(line, margin, y);
          y+=lineHeight;
        });
        var blob=pdf.output('blob');
        showProgress(100,'Terminé');
        done(blob, baseName(state.file.name)+'.pdf');
      }).catch(fail);
    };
    reader.onerror=function(){ fail(new Error('lecture du fichier impossible')); };
    reader.readAsText(state.file);
  }

  function stripHtml(html){
    var d=document.createElement('div');
    d.innerHTML=html;
    return d.textContent||d.innerText||'';
  }

  function ensurePdfJs(){
    if(window.pdfjsLib) return Promise.resolve();
    showProgress(10,'Chargement du moteur…');
    return loadScript('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js').then(function(){
      window.pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
    });
  }

  function convertFromPdf(done,fail){
    ensurePdfJs().then(function(){
      return state.file.arrayBuffer();
    }).then(function(buf){
      showProgress(30,'Lecture du PDF…');
      return window.pdfjsLib.getDocument({data:buf}).promise;
    }).then(function(pdfDoc){
      if(state.target==='txt'){
        var pages=[];
        var i=1;
        function nextPage(){
          if(i>pdfDoc.numPages){
            var blob=new Blob([pages.join('\n\n')],{type:'text/plain'});
            showProgress(100,'Terminé');
            done(blob, baseName(state.file.name)+'.txt');
            return;
          }
          pdfDoc.getPage(i).then(function(page){
            return page.getTextContent();
          }).then(function(tc){
            pages.push(tc.items.map(function(it){return it.str;}).join(' '));
            showProgress(30+Math.round(60*i/pdfDoc.numPages),'Page '+i+' / '+pdfDoc.numPages);
            i++; nextPage();
          }).catch(fail);
        }
        nextPage();
      } else {
        var canvases=[];
        var i=1;
        function nextPage(){
          if(i>pdfDoc.numPages){ finish(); return; }
          pdfDoc.getPage(i).then(function(page){
            var vp=page.getViewport({scale:2});
            var canvas=document.createElement('canvas');
            canvas.width=vp.width; canvas.height=vp.height;
            var ctx=canvas.getContext('2d');
            return page.render({canvasContext:ctx, viewport:vp}).promise.then(function(){
              canvases.push(canvas);
              showProgress(20+Math.round(70*i/pdfDoc.numPages),'Page '+i+' / '+pdfDoc.numPages);
              i++; nextPage();
            });
          }).catch(fail);
        }
        function finish(){
          if(canvases.length===1){
            canvases[0].toBlob(function(blob){
              showProgress(100,'Terminé');
              done(blob, baseName(state.file.name)+'.png');
            },'image/png');
          }else{
            loadScript('https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js').then(function(){
              var zip=new window.JSZip();
              var count=0;
              canvases.forEach(function(canvas, idx){
                canvas.toBlob(function(blob){
                  zip.file('page-'+String(idx+1).padStart(2,'0')+'.png', blob);
                  count++;
                  if(count===canvases.length){
                    zip.generateAsync({type:'blob'}).then(function(blob){
                      showProgress(100,'Terminé');
                      done(blob, baseName(state.file.name)+'-pages.zip');
                    });
                  }
                },'image/png');
              });
            }).catch(fail);
          }
        }
        nextPage();
      }
    }).catch(fail);
  }

  function mdToHtml(src){
    var escaped=src.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
    var html=escaped
      .replace(/^###\s+(.*)$/gm,'<h3>$1</h3>')
      .replace(/^##\s+(.*)$/gm,'<h2>$1</h2>')
      .replace(/^#\s+(.*)$/gm,'<h1>$1</h1>')
      .replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>')
      .replace(/\*(.+?)\*/g,'<em>$1</em>')
      .replace(/^\s*-\s+(.*)$/gm,'<li>$1</li>')
      .replace(/(<li>.*<\/li>\n?)+/g, function(m){return '<ul>'+m+'</ul>';});
    return html.split(/\n{2,}/).map(function(block){
      if(/^<h[123]>|^<ul>/.test(block.trim())) return block;
      if(!block.trim()) return '';
      return '<p>'+block.trim().replace(/\n/g,'<br>')+'</p>';
    }).join('\n');
  }
  function htmlToMd(html){
    var d=document.createElement('div'); d.innerHTML=html;
    return d.textContent||d.innerText||'';
  }

  function convertText(done,fail){
    var reader=new FileReader();
    reader.onload=function(){
      var src=String(reader.result);
      showProgress(50,'Transformation…');
      var out, mime;
      if(state.target==='pdf'){ convertToPdf(done,fail); return; }
      if(state.ext==='md' && state.target==='html'){ out='<!doctype html><meta charset="utf-8">\n'+mdToHtml(src); mime='text/html'; }
      else if((state.ext==='html'||state.ext==='htm') && state.target==='txt'){ out=stripHtml(src); mime='text/plain'; }
      else if((state.ext==='html'||state.ext==='htm') && state.target==='md'){ out=htmlToMd(src); mime='text/markdown'; }
      else if(state.ext==='txt' && state.target==='md'){ out=src; mime='text/markdown'; }
      else if(state.ext==='txt' && state.target==='html'){ out='<!doctype html><meta charset="utf-8">\n<pre>'+src.replace(/&/g,'&amp;').replace(/</g,'&lt;')+'</pre>'; mime='text/html'; }
      else if(state.ext==='md' && state.target==='txt'){ out=src.replace(/[#*_`>-]/g,''); mime='text/plain'; }
      else { out=src; mime='text/plain'; }
      var blob=new Blob([out],{type:mime});
      showProgress(100,'Terminé');
      done(blob, baseName(state.file.name)+'.'+state.target);
    };
    reader.onerror=function(){ fail(new Error('lecture impossible')); };
    reader.readAsText(state.file);
  }

  function convertDocx(done,fail){
    showProgress(10,'Chargement du moteur…');
    loadScript('https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.6.0/mammoth.browser.min.js').then(function(){
      return state.file.arrayBuffer();
    }).then(function(buf){
      showProgress(40,'Extraction du contenu…');
      if(state.target==='txt'){
        return window.mammoth.extractRawText({arrayBuffer:buf}).then(function(r){
          var blob=new Blob([r.value],{type:'text/plain'});
          showProgress(100,'Terminé');
          done(blob, baseName(state.file.name)+'.txt');
        });
      }
      return window.mammoth.convertToHtml({arrayBuffer:buf}).then(function(r){
        if(state.target==='html'){
          var blob=new Blob(['<!doctype html><meta charset="utf-8">\n'+r.value],{type:'text/html'});
          showProgress(100,'Terminé');
          done(blob, baseName(state.file.name)+'.html');
        }else{
          var md=htmlToMd(r.value);
          var blob2=new Blob([md],{type:'text/markdown'});
          showProgress(100,'Terminé');
          done(blob2, baseName(state.file.name)+'.md');
        }
      });
    }).catch(fail);
  }

  function ensureSheetJs(){
    if(window.XLSX) return Promise.resolve();
    showProgress(10,'Chargement du moteur…');
    return loadScript('https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js');
  }

  function convertData(done,fail){
    ensureSheetJs().then(function(){
      showProgress(35,'Lecture des données…');
      if(state.ext==='xlsx' || state.ext==='xls'){
        return state.file.arrayBuffer().then(function(buf){
          var wb=window.XLSX.read(buf,{type:'array'});
          finishData(wb, done, fail);
        });
      }
      return state.file.text().then(function(text){
        var wb;
        if(state.ext==='csv'){
          wb=window.XLSX.read(text,{type:'string'});
        }else{
          var data=JSON.parse(text);
          var arr=Array.isArray(data)?data:[data];
          var ws=window.XLSX.utils.json_to_sheet(arr);
          wb=window.XLSX.utils.book_new();
          window.XLSX.utils.book_append_sheet(wb,ws,'Sheet1');
        }
        finishData(wb, done, fail);
      });
    }).catch(fail);
  }

  function finishData(wb, done, fail){
    showProgress(70,'Génération…');
    try{
      var ws=wb.Sheets[wb.SheetNames[0]];
      if(state.target==='csv'){
        var csv=window.XLSX.utils.sheet_to_csv(ws);
        done(new Blob([csv],{type:'text/csv'}), baseName(state.file.name)+'.csv');
      }else if(state.target==='json'){
        var json=window.XLSX.utils.sheet_to_json(ws);
        done(new Blob([JSON.stringify(json,null,2)],{type:'application/json'}), baseName(state.file.name)+'.json');
      }else if(state.target==='txt'){
        var txt=window.XLSX.utils.sheet_to_csv(ws);
        done(new Blob([txt],{type:'text/plain'}), baseName(state.file.name)+'.txt');
      }else if(state.target==='xlsx'){
        var out=window.XLSX.write(wb,{bookType:'xlsx',type:'array'});
        done(new Blob([out],{type:MIME.xlsx}), baseName(state.file.name)+'.xlsx');
      }
      showProgress(100,'Terminé');
    }catch(err){ fail(err); }
  }

  var ffmpegInstance=null;
  function ensureFfmpeg(){
    if(ffmpegInstance) return Promise.resolve(ffmpegInstance);
    showProgress(8,'Chargement de ffmpeg…');
    return loadScript('https://cdn.jsdelivr.net/npm/@ffmpeg/ffmpeg@0.12.10/dist/umd/ffmpeg.js')
      .then(function(){ return loadScript('https://cdn.jsdelivr.net/npm/@ffmpeg/util@0.12.1/dist/umd/index.js'); })
      .then(function(){
        var FFmpeg=window.FFmpegWASM.FFmpeg;
        ffmpegInstance=new FFmpeg();
        ffmpegInstance.on('progress', function(p){
          var pct=Math.min(95, 15+Math.round((p.progress||0)*80));
          showProgress(pct,'Conversion en cours…');
        });
        showProgress(15,'Chargement du moteur…');
        var baseURL='https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.6/dist/umd';
        return window.FFmpegUtil.toBlobURL(baseURL+'/ffmpeg-core.js','text/javascript')
          .then(function(coreURL){
            return window.FFmpegUtil.toBlobURL(baseURL+'/ffmpeg-core.wasm','application/wasm')
              .then(function(wasmURL){
                return ffmpegInstance.load({coreURL:coreURL, wasmURL:wasmURL});
              });
          }).then(function(){ return ffmpegInstance; });
      });
  }

  function convertMedia(done,fail){
    ensureFfmpeg().then(function(ff){
      showProgress(20,'Préparation du fichier…');
      var inName='input.'+state.ext;
      var outName='output.'+state.target;
      return state.file.arrayBuffer().then(function(buf){
        return window.FFmpegUtil.fetchFile ? window.FFmpegUtil.fetchFile(state.file) : new Uint8Array(buf);
      }).then(function(data){
        return ff.writeFile(inName, data);
      }).then(function(){
        var args=['-i', inName];
        if(state.target==='gif'){
          args=args.concat(['-vf','fps=10,scale=480:-1:flags=lanczos','-t','8']);
        }
        args.push(outName);
        showProgress(25,'Conversion en cours…');
        return ff.exec(args);
      }).then(function(){
        return ff.readFile(outName);
      }).then(function(data){
        var mime = MIME[state.target] || 'application/octet-stream';
        var blob=new Blob([data.buffer ? data.buffer : data], {type:mime});
        showProgress(100,'Terminé');
        done(blob, baseName(state.file.name)+'.'+state.target);
      });
    }).catch(fail);
  }

})();
