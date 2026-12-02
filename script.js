async function nacitajKnihy() {
    const odpoved = await fetch('/knihy');
    const knihy = await odpoved.json();
    const tabulka = document.getElementById('tabulka');
    tabulka.innerHTML = '';

    for (const kniha of knihy) {
        tabulka.innerHTML += `
        <tr>
            <td>${kniha.id}</td>
            <td>${kniha.nazov}</td>
            <td>${kniha.autor}</td>
            <td>${kniha.rok}</td>
            <td>
                <span id="cena${kniha.id}">${kniha.cena} €</span>
                <div id="editor${kniha.id}" hidden>
                    <input id="novaCena${kniha.id}" value="${kniha.cena}">
                    <button onclick="ulozCenu(${kniha.id})">Potvrdiť</button>
                    <button onclick="zrusCenu(${kniha.id})">Zrušiť</button>
                </div>
            </td>
            <td>
                <button onclick="zmenCenu(${kniha.id})">Zmeniť cenu</button>
                <button onclick="vymazKnihu(${kniha.id})">Vymazať</button>
            </td>
        </tr>`;
    }
}

document.getElementById('formular').addEventListener('submit', async function (event) {
    event.preventDefault();

    const kniha = {
        nazov: document.getElementById('nazov').value,
        autor: document.getElementById('autor').value,
        rok: document.getElementById('rok').value,
        cena: document.getElementById('cena').value
    };

    const odpoved = await fetch('/knihy', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(kniha)
    });

    document.getElementById('sprava').textContent = await odpoved.text();
    if (odpoved.ok) {
        document.getElementById('formular').reset();
        nacitajKnihy();
    }
});

function zmenCenu(id) {
    document.getElementById('editor' + id).hidden = false;
}

function zrusCenu(id) {
    document.getElementById('editor' + id).hidden = true;
}

async function ulozCenu(id) {
    const vstup = document.getElementById('novaCena' + id);
    const cena = Number(vstup.value.replace(',', '.'));

    if (vstup.value == '' || Number.isNaN(cena) || cena < 0) {
        document.getElementById('sprava').textContent = 'Neplatná cena';
        return;
    }

    const odpoved = await fetch('/knihy/' + id + '/cena', {
        method: 'PATCH',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({cena: cena})
    });

    document.getElementById('sprava').textContent = await odpoved.text();
    if (odpoved.ok) nacitajKnihy();
}

async function vymazKnihu(id) {
    if (!confirm('Vymazať knihu?')) return;

    const odpoved = await fetch('/knihy/' + id, {method: 'DELETE'});
    document.getElementById('sprava').textContent = await odpoved.text();
    if (odpoved.ok) nacitajKnihy();
}

nacitajKnihy();
