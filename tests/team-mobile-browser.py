# Local-only visual and responsive check, with fake cookies from the HTTP fixture.
import os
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
                page.screenshot(path=str(out/f'{role.lower()}-390.png'),full_page=True)
        ctx.close()
    browser.close()
print('PASS : affichage 320, 360, 390, 768 et 1280 px pour le dirigeant et le salarié.')
