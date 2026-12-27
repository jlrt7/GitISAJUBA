import test from 'node:test';
import assert from 'node:assert/strict';
import app from '../src/app.js';

test('sirve las páginas públicas sin exponer archivos internos del proyecto', async (t) => {
    const server = app.listen(0);
    await new Promise((resolve) => server.once('listening', resolve));
    t.after(() => new Promise((resolve, reject) => {
        server.close((error) => error ? reject(error) : resolve());
    }));

    const { port } = server.address();
    const baseUrl = `http://127.0.0.1:${port}`;

    const [home, page, newsPage, newsScript, publicistaView, publicistaScript, adminPage, adminCentersPage, adminDashboardView, privateNewsPage, encodedApiPath, databaseFile, admissionStatusPage, admissionStatusScript] = await Promise.all([
        fetch(`${baseUrl}/`),
        fetch(`${baseUrl}/paginas/login.html`),
        fetch(`${baseUrl}/paginas/noticias.html`),
        fetch(`${baseUrl}/js/noticias.js`),
        fetch(`${baseUrl}/componentes/dashboards/publicista.html`),
        fetch(`${baseUrl}/js/publicista-noticias.js`),
        fetch(`${baseUrl}/paginas/administrativo.html`),
        fetch(`${baseUrl}/paginas/administracion-centros.html`),
        fetch(`${baseUrl}/componentes/dashboards/admin.html`),
        fetch(`${baseUrl}/paginas/publicista-noticias.html`),
        fetch(`${baseUrl}/%61pi/src/controllers/auth.controllers.js`),
        fetch(`${baseUrl}/database.sql`),
        fetch(`${baseUrl}/paginas/estado-admision.html`),
        fetch(`${baseUrl}/js/estado-admision.js`)
    ]);

    assert.equal(home.status, 200);
    assert.equal(page.status, 200);
    assert.equal(newsPage.status, 200);
    assert.equal(newsScript.status, 200);
    assert.equal(publicistaView.status, 200);
    assert.equal(publicistaScript.status, 200);
    assert.equal(adminCentersPage.status, 200);
    assert.equal(adminDashboardView.status, 200);
    assert.equal(privateNewsPage.status, 404);
    const adminHtml = await adminPage.text();
    const adminCentersHtml = await adminCentersPage.text();
    const adminDashboardHtml = await adminDashboardView.text();
    assert.match(adminHtml, /value="publicista"/);
    assert.doesNotMatch(adminHtml, /centrosBody|regionalesBody|distritosBody/);
    assert.doesNotMatch(adminHtml, /noticiasBody|noticiaForm/);
    assert.match(adminCentersHtml, /centrosBody/);
    const catalogSections = adminCentersHtml.match(/<details class="admin-catalog-section">[\s\S]*?<\/details>/g) || [];
    assert.equal(catalogSections.length, 3);
    assert.doesNotMatch(adminCentersHtml, /<details[^>]*\bopen\b/);
    assert.deepEqual(catalogSections.map((section) => [
        /<summary>Ver regionales<\/summary>/.test(section),
        /<summary>Ver distritos<\/summary>/.test(section),
        /<summary>Ver centros educativos<\/summary>/.test(section),
        /id="nuevaRegional"|id="nuevoDistrito"|id="nuevoCentro"/.test(section)
    ]), [
        [true, false, false, true],
        [false, true, false, true],
        [false, false, true, true]
    ]);
    assert.match(adminDashboardHtml, /href="\/admin\/centros"/);
    assert.equal(encodedApiPath.status, 404);
    assert.equal(databaseFile.status, 404);
    assert.equal(admissionStatusPage.status, 200);
    assert.equal(admissionStatusScript.status, 200);
    const admissionHtml = await admissionStatusPage.text();
    const admissionScript = await admissionStatusScript.text();
    assert.match(admissionHtml, /Folio de admisión/);
    assert.doesNotMatch(admissionHtml, /correctionKey|Clave privada/);
    assert.doesNotMatch(admissionScript, /X-Admission-Key|correctionKey/);
});
