"""Optional local UI regression test. The HTTP harness starts a fake Supabase server.
No network call to the actual project and no real document is issued."""
import os
from playwright.sync_api import sync_playwright, expect
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH", "/usr/bin/chromium"), args=["--no-sandbox"])
    context = browser.new_context(viewport={"width": 390, "height": 800})
    context.add_cookies([{"name":"sb-127-auth-token","value":os.environ["TEST_COOKIE"],"url":"http://127.0.0.1:3985"}])
    page = context.new_page()
    for path in ["argent", "devis"]:
        url = f'http://127.0.0.1:3985/{path}/{os.environ["TEST_ID"]}'
        page.goto(url)
        page.get_by_role("button", name="Préparer l’émission définitive").click()
        regime=page.get_by_label("Régime de TVA de votre entreprise")
        regime.select_option("franchise")
        # On the second pass the shared fake lines already have zero VAT.
        if path=="argent":
            expect(page.get_by_text("Taux enregistrés dans le brouillon : 20 %")).to_be_visible()
            expect(page.get_by_text("TVA incompatible : ligne(s) 1.")).to_be_visible()
            expect(page.get_by_role("button",name="Émettre définitivement la facture")).to_be_disabled()
            expect(page.get_by_label("Identité juridique exacte",exact=False)).to_have_count(0)
            page.get_by_role("link",name="Retour aux montants du brouillon").click()
        else:
            expect(page.get_by_text("Taux enregistrés dans le brouillon : 0 %")).to_be_visible()
            page.get_by_role("button",name="Retour au brouillon").click()
        page.get_by_role("button",name="TVA non applicable : mettre toutes les lignes à 0 %").click()
        expect(page.get_by_label("Taux de TVA (%)")).to_have_value("0")
        page.get_by_role("button",name="Enregistrer le brouillon" if path=="argent" else "Enregistrer le devis",exact=True).click()
        expect(page.get_by_role("status").filter(has_text="Dernier enregistrement réussi")).to_be_visible(timeout=15000)
        page.reload()
        page.get_by_role("button",name="Préparer l’émission définitive").click()
        regime.select_option("franchise")
        expect(page.get_by_text("Taux enregistrés dans le brouillon : 0 %")).to_be_visible()
        expect(page.get_by_label("Identité juridique exacte",exact=False)).to_be_visible()
        expect(page.get_by_role("button",name="Émettre définitivement la facture" if path=="argent" else "Établir le devis définitif",exact=True)).to_be_enabled()
        regime.select_option("normal")
        expect(page.get_by_text("Renseignez le véritable numéro de TVA",exact=False)).to_be_visible()
        regime.select_option("franchise")
        expect(page.get_by_text("Renseignez le véritable numéro de TVA",exact=False)).to_have_count(0)
        print(path + ": régime vérifié sur taux sauvegardés, action 0 %, enregistrement réel côté Next.js avec base fictive, pas d’émission.")
    # Public signup and employee join: both legal checkboxes are mandatory and
    # unchecked by default; no request is submitted to real services.
    public=browser.new_context(viewport={"width":390,"height":844})
    pg=public.new_page()
    for path in ["/connexion#inscription","/rejoindre?token=11111111-1111-4111-8111-111111111111"]:
        pg.goto("http://127.0.0.1:3985"+path)
        for field in ["legal_terms","legal_privacy"]:
            check=pg.locator('input[name="'+field+'"]')
            expect(check).to_have_count(1)
            assert not check.is_checked()
            assert check.evaluate("(el)=>el.required && !el.validity.valid")
            check.check()
            assert check.evaluate("(el)=>el.validity.valid")
    for width in [320,390,768]:
        pg.set_viewport_size({"width":width,"height":844})
        pg.goto("http://127.0.0.1:3985/aide/assistant")
        pg.get_by_label("Votre question sur DASH FLASH").fill("Comment joindre des photos ?")
        pg.get_by_role("button",name="Rechercher dans l’aide").click()
        expect(pg.get_by_text("jusqu’à cinq photos",exact=False)).to_be_visible()
        assert pg.evaluate("document.documentElement.scrollWidth <= document.documentElement.clientWidth+1")
    pg.get_by_label("Votre question sur DASH FLASH").fill("astronomie cosmologie")
    pg.get_by_role("button",name="Rechercher dans l’aide").click()
    expect(pg.get_by_text("Aucune réponse exacte trouvée")).to_be_visible()
    print("Inscription : cases obligatoires non cochées ; aide interactive : réponse pertinente, repli et 3 largeurs OK.")
    public.close()
    browser.close()
