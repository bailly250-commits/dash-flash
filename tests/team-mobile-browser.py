# Local-only visual and responsive check, with fake cookies from the HTTP fixture.
import os
import base64
from pathlib import Path
from playwright.sync_api import sync_playwright
base='http://127.0.0.1:3995'
out=Path('../screenshots');out.mkdir(exist_ok=True)
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox'])
    for role,route in [('OWNER','/equipe'),('EMPLOYEE','/mon-planning')]:
        ctx=browser.new_context(viewport={'width':390,'height':844},permissions=['clipboard-read','clipboard-write'])
        name,value=os.environ['TEAM_'+role+'_COOKIE'].split('=',1)
        ctx.add_cookies([{'name':name,'value':value,'url':base,'httpOnly':True,'sameSite':'Lax'}])
        page=ctx.new_page()
        page.set_default_timeout(10000)
        for width in [320,360,390,768,1280]:
            page.set_viewport_size({'width':width,'height':844})
            page.goto(base+route,wait_until='networkidle')
            title='Mon équipe' if role=='OWNER' else 'Mon planning'
            page.get_by_role('heading',name=title,exact=True).wait_for()
            assert page.evaluate('document.documentElement.scrollWidth <= document.documentElement.clientWidth+1'),(role,width,page.evaluate('document.documentElement.scrollWidth'))
            if width==390:
                if role=='OWNER':
                    link=page.locator('input[readonly]').first
                    link.wait_for();assert link.input_value().startswith(base+'/rejoindre?token=')
                    page.locator('summary').filter(has_text='Planifier une intervention').click()
                    page.locator('select[name=chantier]').first.select_option(index=1)
                    assert page.locator('input[name=title]').first.input_value()=='Chantier Test'
                    assert page.locator('input[name=address]').first.input_value()=='Adresse de test'
                    assert page.evaluate('document.documentElement.scrollWidth <= document.documentElement.clientWidth+1')
                else:
                    assert page.get_by_role('button',name='Transmettre le compte rendu').count()==1
                    # Real browser conversion and removal; no external image required.
                    sample=base64.b64decode(os.environ['TEAM_PHOTO_BASE64'])
                    page.get_by_label('Choisir des photos').set_input_files([{'name':'avant.jpg','mimeType':'image/jpeg','buffer':sample},{'name':'apres.jpg','mimeType':'image/jpeg','buffer':sample}])
                    page.get_by_label('Catégorie photo 2').wait_for()
                    page.get_by_label('Catégorie photo 1').select_option('avant')
                    page.get_by_label('Catégorie photo 2').select_option('apres')
                    assert page.locator('input[name=photos]').evaluate('(e)=>e.files.length')==2
                    assert page.locator('input[name=photoCategory]').evaluate_all('(es)=>es.map(e=>e.value)')==['avant','apres']
                    page.get_by_role('button',name='Retirer').first.click()
                    assert page.locator('input[name=photos]').evaluate('(e)=>e.files.length')==1
                    page.get_by_role('button',name='Retirer').first.click()
                    assert page.locator('input[name=photos]').evaluate('(e)=>e.files.length')==0
                page.screenshot(path=str(out/f'{role.lower()}-390.png'),full_page=True)
        ctx.close()
    # Complete a real photo report through the browser, then read it as owner.
    if os.environ.get('TEAM_BROWSER_SUBMIT')=='1':
        def profile(role):
            ctx=browser.new_context(viewport={'width':390,'height':844})
            name,value=os.environ['TEAM_'+role+'_COOKIE'].split('=',1)
            ctx.add_cookies([{'name':name,'value':value,'url':base,'httpOnly':True,'sameSite':'Lax'}])
            page=ctx.new_page()
            page.set_default_timeout(15000)
            return ctx,page
        emp,pg=profile('EMPLOYEE')
        pg.goto(base+'/mon-planning',wait_until='networkidle')
        pg.locator('textarea[name=body]').fill('Rapport test transmis')
        sample=base64.b64decode(os.environ['TEAM_PHOTO_BASE64'])
        files=[{'name':n,'mimeType':'image/jpeg','buffer':sample} for n in ('avant.jpg','apres.jpg')]
        pg.get_by_label('Choisir des photos').set_input_files(files)
        pg.get_by_label('Catégorie photo 2').wait_for()
        pg.get_by_label('Catégorie photo 1').select_option('avant')
        pg.get_by_label('Catégorie photo 2').select_option('apres')
        pg.get_by_text('Intervention terminée',exact=True).click()
        pg.get_by_role('button',name='Transmettre le compte rendu').click()
        pg.get_by_text('Compte rendu transmis à votre employeur.',exact=True).wait_for()
        pg.locator('img[alt="Après · photo 2"]').wait_for()
        pg.wait_for_function('Array.from(document.querySelectorAll("img")).every(i=>i.complete&&i.naturalWidth>0)')
        owner,pg2=profile('OWNER')
        pg2.goto(base+'/equipe',wait_until='networkidle')
        pg2.locator('img[alt="Après · photo 2"]').wait_for()
        pg2.wait_for_function('Array.from(document.querySelectorAll("img")).every(i=>i.complete&&i.naturalWidth>0)')
        assert pg2.get_by_text('Rapport test transmis',exact=True).count()==1
        emp.close();owner.close()
        print('PASS : transmission réelle via navigateur de 2 photos, consultation dirigeant.')
    browser.close()
print('PASS : affichage 320, 360, 390, 768 et 1280 px pour le dirigeant et le salarié.')
