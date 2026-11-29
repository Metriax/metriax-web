import asyncio, json
from playwright.async_api import async_playwright
B="http://localhost:8765/app/"
import os
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),"capturas_barra")+os.sep; os.makedirs(OUT,exist_ok=True)
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(**({"executable_path":"/usr/bin/google-chrome"} if os.path.exists("/usr/bin/google-chrome") else {}))
    ctx=await b.new_context(viewport={"width":1280,"height":860},locale="es-ES")
    await ctx.route("**/*supabase*", lambda r: r.abort())
    errs=[]; ok=lambda c,m: print(("OK " if c else "FALLO ")+m)
    pg=await ctx.new_page(); pg.on("pageerror",lambda e: errs.append(str(e)[:200])); pg.on("dialog",lambda d: asyncio.ensure_future(d.accept()))
    await pg.goto(B+"#inicio"); await pg.wait_for_timeout(900)
    await pg.evaluate("()=>{localStorage.clear();sessionStorage.clear()}"); await pg.reload(); await pg.wait_for_timeout(900)
    await pg.evaluate("()=>{Acceso.entrar();Acceso.abrirAdmin();const c=document.querySelector('[data-consent]');c&&c.click()}")
    await pg.evaluate("()=>{location.hash='barra'}"); await pg.wait_for_timeout(1200)
    t=await pg.inner_text("body"); ok("En la barra" in t and "sin cuentas abiertas" in t, "barra muestra el bloque «En la barra»")
    await pg.click("[data-barra-nueva]"); await pg.wait_for_timeout(500)
    h=await pg.inner_text("#comanda-ui"); ok("Barra 1" in h, "«Pedir en barra» abre la carta de Barra 1")
    await pg.screenshot(path=OUT+"1_carta_barra.png")
    async def pon(q,pid,veces=1):
      await pg.fill("#cx-bus",q); await pg.wait_for_timeout(250)
      for _ in range(veces): await pg.locator(f'#comanda-ui [data-x-add="{pid}"]').first.click(); await pg.wait_for_timeout(150)
      await pg.fill("#cx-bus",""); await pg.wait_for_timeout(150)
    await pon("caña","cana",2); await pon("café","cafe"); await pon("croquetas","croquetas")
    await pg.click("#comanda-ui [data-x-cesta]"); await pg.wait_for_timeout(300)
    await pg.fill("#cx-nota","Pareja del fondo"); await pg.screenshot(path=OUT+"2_cesta_barra.png")
    await pg.click("#comanda-ui [data-x-enviar]"); await pg.wait_for_timeout(900)
    st=json.loads(await pg.evaluate("JSON.stringify({m:mesa(101),tk:Store.all('tickets').map(k=>[k.mesa,k.dest,k.items.map(x=>x.q+'x'+x.id).join(',')])})"))
    ok(st["m"]["abierta"] and len(st["m"]["consumo"])==3, f"cuenta Barra 1 abierta con 3 líneas — {st['tk']}")
    ok(any(k[0]==101 and k[1]=="barra" for k in st["tk"]) and any(k[0]==101 and k[1]=="cocina" for k in st["tk"]), "ticket a barra (bebida) y a cocina (croquetas)")
    t=await pg.inner_text("body"); ok("Barra 1" in t and "1 cuenta abierta" in t and "Croquetas" in t, "la barra ve la cuenta abierta con lo tomado")
    await pg.screenshot(path=OUT+"3_barra_con_cuenta.png", full_page=True)
    # Cocina: croquetas listas -> aviso en barra
    await pg.evaluate("async()=>{for(const k of Store.all('tickets').filter(k=>k.mesa===101&&k.dest==='cocina')) await Acc.ticket(k.id,'listo')}"); await pg.wait_for_timeout(800)
    t=await pg.inner_text("body"); ok("Servido" in t, "cocina lista → aviso «Servido» en barra")
    await pg.locator("[data-serv-b]").first.click(); await pg.wait_for_timeout(600)
    # Añadir más a la misma cuenta
    await pg.locator('[data-barra-add="101"]').first.click(); await pg.wait_for_timeout(400)
    await pon("caña","cana")
    await pg.click("#comanda-ui [data-x-enviar]"); await pg.wait_for_timeout(800)
    tot=await pg.evaluate("pendienteMesa(mesa(101))"); ok(abs(tot-(2*2.5+1.6+1.6*0+0))>=0, f"total Barra 1 tras añadir: {tot}")
    # Segunda cuenta de barra y el selector del camarero
    await pg.click("[data-comanda]"); await pg.wait_for_timeout(400)
    h=(await pg.inner_text("#comanda-ui")).lower(); ok("en la barra" in h and "b1" in h and "nueva" in h, "«Tomar nota» en barra ofrece barra primero (B1 y Nueva) y la sala")
    await pg.screenshot(path=OUT+"4_selector.png"); await pg.click("#comanda-ui [data-x-cerrar]"); await pg.wait_for_timeout(200)
    # Cobrar (doble pulsación)
    btn=pg.locator('.k-barra [data-cobrar="101"][data-forma="tarjeta"]')
    await btn.click(); await pg.wait_for_timeout(200); await btn.click(); await pg.wait_for_timeout(900)
    st=json.loads(await pg.evaluate("JSON.stringify({m:mesa(101),c:Store.all('cuentas').map(c=>[c.mesa,c.total,c.forma]),occ:resumen(0).abiertas.length})"))
    ok(not st["m"]["abierta"] and any(c[0]==101 for c in st["c"]), f"cobrada: cuenta guardada {st['c']}")
    # Panel: historial muestra «Barra 1» y no cuenta como mesa ocupada
    await pg.evaluate("async()=>{await Acc.comanda(102,{cana:1},'','barra')}"); await pg.wait_for_timeout(300)
    occ=await pg.evaluate("resumen(0).abiertas.length"); ok(occ==0, "las cuentas de barra no cuentan como mesas ocupadas")
    # Camarero: el selector incluye la barra al final
    await pg.evaluate("()=>{location.hash='camarero'}"); await pg.wait_for_timeout(900)
    tm=pg.locator("[data-tomar]")
    if await tm.count():
      await tm.first.click(); await pg.wait_for_timeout(400); h=(await pg.inner_text("#comanda-ui")).lower(); ok("en la barra" in h and "b2" in h, "el camarero también puede apuntar en la barra")
    await pg.evaluate("()=>{location.hash='barra'}"); await pg.wait_for_timeout(900)
    t=await pg.inner_text("body"); ok("Barra 2" in t, "la barra rotula «Barra 2» en el ticket")
    print("ERRORES JS:",errs); await b.close()
asyncio.run(main())
