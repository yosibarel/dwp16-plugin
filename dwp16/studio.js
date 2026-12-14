(() => {
  const $ = selector => document.querySelector(selector)
  const all = selector => [...document.querySelectorAll(selector)]
  const dialog = $('.image-dialog')
  const artwork = dialog.querySelector('.dialog-artwork')
  // Keep the crop and tutorial highlights aligned in the enlarged view.
  function zoom(frame) {
    const enlarged = frame.cloneNode(true)
    const { width, height } = frame.getBoundingClientRect()
    enlarged.style.width = 'min(100%, calc((100dvh - 165px) * ' + width / height + '))'
    artwork.before(enlarged)
    artwork.hidden = true
    dialog.querySelector('.dialog-caption').textContent = [...frame.querySelectorAll('img')].map(img => img.alt).join(' · ')
    document.body.classList.add('dialog-open')
    dialog.addEventListener('close', () => {
      enlarged.remove()
      artwork.hidden = false
    }, { once: true })
    dialog.showModal()
  }
  function frame(file,alt,[x,y,w,h],marks=[],sourceWidth=1968){
    const node=document.createElement('span')
    node.className='frame'
    node.style.aspectRatio=w+'/'+h
    const img=new Image()
    img.src='shots/'+file+'.png'
    img.alt=alt
    Object.assign(img.style,{width:100*sourceWidth/w+'%',left:-100*x/w+'%',top:-100*y/h+'%'})
    node.append(img)
    marks.forEach(([left,top,width,height])=>{
      const mark=document.createElement('span')
      mark.className='mark'
      Object.assign(mark.style,{left:100*(left-x)/w+'%',top:100*(top-y)/h+'%',width:100*width/w+'%',height:100*height/h+'%'})
      node.append(mark)
    })
    return node
  }

  if ($('.walk')) {
    // Crops and highlights use the 1920 x 1080 coordinates of the 3.1 recordings.
    const steps = [
      [
        ['toolbar', 'AI beside the Info button in the top bar', [1410,29,315,56], [[1630,38,39,40]]],
        ['settings', 'Show Tutorial in AI / MCP settings', [448,165,1020,214], [[1351,173,115,43],[925,326,175,40]]]
      ],
      [
        ['chapters', 'Workspace selected in the chapter list', [564,194,793,718], [[578,285,242,31]]]
      ],
      [
        ['chapters', 'Stations, Last played and the Subtitles switch', [564,442,793,470], [[857,469,468,36],[659,856,118,44]]]
      ],
      [
        ['chapters', 'Play All and Start chapter at the bottom of the picker', [949,787,407,123], [[1080,857,111,43],[1193,857,145,43]]]
      ],
      [
        ['navigation', 'Lesson controls, station timeline and chapter navigation']
      ]
    ]
    const buttons = all('.steps button')
    const [back,next] = all('.controls button')
    const photo = $('#step-photo')
    const enlarge = () => zoom(photo.querySelector('.step-frames'))
    $('#expand-step').onclick = enlarge
    function setStep(k) {
      const button = document.createElement('button')
      const group = document.createElement('span')
      group.className = 'step-frames'
      for (const [file,alt,crop,marks] of steps[k]) {
        if (file === 'navigation') {
          const image = new Image()
          image.src = 'shots/lesson-navigation.svg'
          image.alt = alt
          image.className = 'lesson-illustration'
          group.append(image)
        } else {
          group.append(frame('tutorial-' + file, alt, crop, marks, 1920))
        }
      }
      button.append(group)
      const last = k === steps.length - 1
      const title = buttons[k].querySelector('span').firstChild.textContent
      button.setAttribute('aria-label', title + (last ? ' — enlarge' : ' — show next step'))
      if (!last) button.dataset.next = 'true'
      button.onclick = last ? enlarge : () => {
        setStep(k + 1)
        photo.querySelector('button').focus({preventScroll:true})
      }
      photo.replaceChildren(button)
      $('#step-name').textContent = (k + 1) + ' / ' + steps.length + ' · ' + title
      buttons.forEach((b,i) => b.setAttribute('aria-pressed', k === i))
      back.disabled = k === 0
      next.disabled = last
      back.onclick = () => setStep(k - 1)
      next.onclick = () => setStep(k + 1)
    }
    buttons.forEach((b,i) => b.onclick = () => {
      setStep(i)
      const bounds = photo.getBoundingClientRect()
      const header = $('.site-header').getBoundingClientRect()
      if (bounds.top < header.bottom || bounds.bottom > innerHeight) {
        photo.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
      }
    })
    setStep(0)
    return
  }

  const settings = [338,85,1292,753]
  const setup = frame('connect', 'Enable MCP and Copy Prompt in AI / MCP settings', settings, [[394,301,173,51],[937,302,219,50]])
  $('#setup-photo').append(setup)
  all('.image-zoom .frame').forEach(frame => {
    const button = frame.closest('button')
    button.onclick = () => zoom(button.querySelector('.frame'))
  })
  function choices(id,choose){
    const buttons=all(id+' button')
    buttons.forEach((el,i)=>el.onclick=()=>{
      buttons.forEach(b=>b.setAttribute('aria-pressed',el===b))
      choose(i)
    })
  }
  // The shared site script only sets up gtag outside local previews.
  function trackAgentAction(event, promptId) {
    if (typeof window.gtag !== 'function') return
    try {
      const params = { product: 'DWP-16' }
      if (promptId) params.prompt_id = promptId
      window.gtag('event', event, params)
    } catch {
      // Analytics must never interrupt the example or clipboard feedback.
    }
  }
  $('#setup').addEventListener('toggle', event => {
    trackAgentAction(event.currentTarget.open ? 'dwp16_ai_setup_open' : 'dwp16_ai_setup_close')
  })

  const example = $('#examples button')
  const prompt = $('.prompt-demo blockquote')
  const hint = $('#prompt-hint')
  example.dataset.prompt = prompt.textContent
  const inputs = {
    clip: hint.textContent,
    kick: 'Attach your kick sample to the agent or give it the local file path.'
  }
  const copy = $('#copy span')
  let selectedId = example.dataset.promptId
  let resetCopy
  choices('#examples', i => {
    const { prompt: text, input, promptId } = all('#examples button')[i].dataset
    if (promptId !== selectedId) trackAgentAction('dwp16_prompt_select', promptId)
    selectedId = promptId
    prompt.textContent = text
    hint.textContent = inputs[input] || 'Paste this into your connected agent.'
    copy.textContent = 'Copy example'
  })
  $('#copy').onclick=async()=>{
    const copiedId = selectedId
    try{
      await navigator.clipboard.writeText(prompt.textContent)
      trackAgentAction('dwp16_prompt_copy', copiedId)
      if (copiedId !== selectedId) return
      copy.textContent='Copied'
    }catch{
      trackAgentAction('dwp16_prompt_copy_fallback', copiedId)
      if (copiedId !== selectedId) return
      window.getSelection().selectAllChildren(prompt)
      copy.textContent='Select & copy'
    }
    clearTimeout(resetCopy)
    resetCopy=setTimeout(()=>copy.textContent='Copy example',1900)
  }

  const envelope=[
    ['up','975 ms attack','The sound rises from silence to full level over the first 975 milliseconds.'],
    ['down','1,550 ms release','Let go near the end of the loop. The dashed line shows the rest of the release as the sample wraps back to the start.'],
    ['tail','Reverse playback','Read the line from right to left. The release continues from the other end of the loop until the sound fades out.']
  ]
  let view=0,context,audio,source,generation=0
  const listen=$('#listen')
  function stop(){
    generation++
    if(source){source.onended=null;source.stop();source.disconnect();source=null}
    listen.textContent='Hear example'
  }
  function showEnvelope(i){
    stop()
    view=i
    const [file,title,description]=envelope[i]
    $('#time').textContent=title
    $('#explain').textContent=description
    const image = $('#loop-image img')
    image.src = 'shots/' + file + '.png'
    image.alt = 'Glass Steps stereo loop with ' + title
  }
  choices('#envelope',showEnvelope)
  showEnvelope(0)
  // Illustrate the photographed timings in Web Audio using the same source sample.
  listen.onclick=async()=>{
    if(source){stop();return}
    const id=++generation
    try{
      context??=new AudioContext()
      await context.resume()
      audio??=await context.decodeAudioData(await (await fetch('shots/glass-steps.wav')).arrayBuffer())
      if(id!==generation)return
      const buffer=context.createBuffer(audio.numberOfChannels,audio.length,audio.sampleRate)
      for(let ch=0;ch<audio.numberOfChannels;ch++){
        const data=audio.getChannelData(ch)
        buffer.copyToChannel(view===2?data.slice().reverse():data,ch)
      }
      const gain=context.createGain()
      source=context.createBufferSource()
      source.buffer=buffer
      source.loop=true
      source.loopStart=.375
      source.loopEnd=2.625
      source.connect(gain).connect(context.destination)
      const t=context.currentTime
      gain.gain.setValueAtTime(0,t)
      gain.gain.linearRampToValueAtTime(.72,t+(view===0 ? .975 : .01))
      gain.gain.setValueAtTime(.72,t+1.78)
      gain.gain.linearRampToValueAtTime(0,t+1.78+(view===0 ? .08 : 1.55))
      source.onended=()=>{source.disconnect();source=null;stop()}
      source.start(t,.375)
      source.stop(t+(view===0?1.88:3.35))
      listen.textContent='Stop example'
    }catch{
      if(id===generation)listen.textContent='Retry audio'
    }
  }
  addEventListener('pagehide',stop)
})()
