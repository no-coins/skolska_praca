const API_URL = '/api/knihy';
const formular = document.getElementById('formular');
const tabulka = document.getElementById('tabulka');
const sprava = document.getElementById('sprava');
const editor = document.getElementById('editor');
const editForm = document.getElementById('edit-form');
const hladatInput = document.getElementById('hladatInput');
const zoraditSelect = document.getElementById('zoraditSelect');
const smerSelect = document.getElementById('smerSelect');
let upravovanaKnihaId = null;
let nacitavanieController;
const filterStorageKey = 'filterKnih';

function obnovFilter() {
    const ulozenyFilter = localStorage.getItem(filterStorageKey);
    if (!ulozenyFilter) return;

    try {
        const filter = JSON.parse(ulozenyFilter);
        const povoleneStlpce = Array.from(zoraditSelect.options, function (option) {
            return option.value;
        });
        if (typeof filter.hladat === 'string') hladatInput.value = filter.hladat;
        if (povoleneStlpce.includes(filter.zoradit)) zoraditSelect.value = filter.zoradit;
        if (filter.smer === 'ASC' || filter.smer === 'DESC') smerSelect.value = filter.smer;
    } catch (chyba) {
        localStorage.removeItem(filterStorageKey);
    }
}

function ulozFilter() {
    localStorage.setItem(filterStorageKey, JSON.stringify({
        hladat: hladatInput.value,
        zoradit: zoraditSelect.value,
        smer: smerSelect.value
    }));
}

function zobrazSpravu(text) {
    sprava.textContent = text;
}

async function precitajOdpoved(odpoved) {
    const text = await odpoved.text();
    if (!odpoved.ok) {
        throw new Error(text || 'Požiadavka zlyhala');
    }
    return text;
}

function pridajBunku(riadok, hodnota) {
    const bunka = document.createElement('td');
    bunka.textContent = hodnota;
    riadok.appendChild(bunka);
    return bunka;
}

function pridajTlacidlo(kontajner, text, akcia) {
    const tlacidlo = document.createElement('button');
    tlacidlo.type = 'button';
    tlacidlo.textContent = text;
    tlacidlo.addEventListener('click', akcia);
    kontajner.appendChild(tlacidlo);
}

function vytvorRiadok(kniha) {
    const riadok = document.createElement('tr');
    pridajBunku(riadok, kniha.id);
    pridajBunku(riadok, kniha.nazov);
    pridajBunku(riadok, kniha.autor);
    pridajBunku(riadok, kniha.rok);
    pridajBunku(riadok, `${Number(kniha.cena).toFixed(2)} €`);
    pridajBunku(riadok, kniha.kategoria || 'Nezaradené');
    pridajBunku(riadok, kniha.pocet_kusov);

    const akcie = document.createElement('td');
    const pozicatBtn = document.createElement('button');
    pozicatBtn.type = 'button';
    pozicatBtn.textContent = 'Požičať';
    pozicatBtn.disabled = Number(kniha.pocet_kusov) < 1;
    pozicatBtn.addEventListener('click', function () {
        pozicajKnihu(kniha.id);
    });
    akcie.appendChild(pozicatBtn);
    pridajTlacidlo(akcie, 'Upraviť', function () {
        otvorUpravu(kniha);
    });
    pridajTlacidlo(akcie, 'Zmeniť cenu', function () {
        zmenCenu(kniha);
    });
    pridajTlacidlo(akcie, 'Vymazať', function () {
        vymazKnihu(kniha.id);
    });
    riadok.appendChild(akcie);
    return riadok;
}

async function nacitajKnihy() {
    if (nacitavanieController) {
        nacitavanieController.abort();
    }
    const controller = new AbortController();
    nacitavanieController = controller;
    const hladat = hladatInput.value;
    const zoradit = zoraditSelect.value;
    const smer = smerSelect.value;
    const params = new URLSearchParams({hladat: hladat, zoradit: zoradit, smer: smer});

    try {
        const odpoved = await fetch(`${API_URL}?${params.toString()}`, {
            signal: controller.signal
        });
        if (!odpoved.ok) {
            throw new Error(await odpoved.text() || 'Knihy sa nepodarilo načítať');
        }
        const knihy = await odpoved.json();
        tabulka.replaceChildren(...knihy.map(vytvorRiadok));
    } catch (chyba) {
        if (chyba.name !== 'AbortError') {
            zobrazSpravu(chyba.message);
        }
    }
}

async function pozicajKnihu(id) {
    try {
        const odpoved = await fetch('/api/vypozicky', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({kniha_id: id})
        });
        const data = await odpoved.json();
        if (!odpoved.ok) throw new Error(data.sprava || 'Požičanie sa nepodarilo');
        zobrazSpravu(data.sprava);
        await nacitajKnihy();
    } catch (chyba) {
        zobrazSpravu(chyba.message);
    }
}

formular.addEventListener('submit', async function (udalost) {
    udalost.preventDefault();
    const udaje = new FormData(formular);
    const kniha = {
        nazov: udaje.get('nazov').trim(),
        autor: udaje.get('autor').trim(),
        rok: Number(udaje.get('rok')),
        cena: Number(udaje.get('cena')),
        kategoria: udaje.get('kategoria').trim()
    };

    try {
        const odpoved = await fetch(API_URL, {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify(kniha)
        });
        zobrazSpravu(await precitajOdpoved(odpoved));
        formular.reset();
        await nacitajKnihy();
    } catch (chyba) {
        zobrazSpravu(chyba.message);
    }
});

function otvorUpravu(kniha) {
    upravovanaKnihaId = kniha.id;
    const udaje = new FormData();
    udaje.set('nazov', kniha.nazov);
    udaje.set('autor', kniha.autor);
    udaje.set('rok', kniha.rok);
    udaje.set('cena', kniha.cena);
    udaje.set('kategoria', kniha.kategoria || 'Nezaradené');
    for (const [nazov, hodnota] of udaje.entries()) {
        editForm.elements.namedItem(nazov).value = hodnota;
    }
    editor.showModal();
}

document.getElementById('zrusit-edit').addEventListener('click', function () {
    editor.close();
});

editForm.addEventListener('submit', async function (udalost) {
    udalost.preventDefault();
    const udaje = new FormData(editForm);
    const kniha = {
        nazov: udaje.get('nazov').trim(),
        autor: udaje.get('autor').trim(),
        rok: Number(udaje.get('rok')),
        cena: Number(udaje.get('cena')),
        kategoria: udaje.get('kategoria').trim()
    };

    try {
        const odpoved = await fetch(`${API_URL}/${upravovanaKnihaId}`, {
            method: 'PUT',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify(kniha)
        });
        zobrazSpravu(await precitajOdpoved(odpoved));
        editor.close();
        await nacitajKnihy();
    } catch (chyba) {
        zobrazSpravu(chyba.message);
    }
});

async function zmenCenu(kniha) {
    const vstup = prompt('Zadaj novú cenu:', kniha.cena);
    if (vstup === null) return;

    const cena = Number(vstup.replace(',', '.'));
    if (vstup.trim() === '' || !Number.isFinite(cena) || cena < 0) {
        zobrazSpravu('Neplatná cena');
        return;
    }

    try {
        const odpoved = await fetch(`${API_URL}/${kniha.id}/cena`, {
            method: 'PATCH',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({cena: cena})
        });
        zobrazSpravu(await precitajOdpoved(odpoved));
        await nacitajKnihy();
    } catch (chyba) {
        zobrazSpravu(chyba.message);
    }
}

async function vymazKnihu(id) {
    if (!confirm('Vymazať knihu?')) return;

    try {
        const odpoved = await fetch(`${API_URL}/${id}`, {method: 'DELETE'});
        zobrazSpravu(await precitajOdpoved(odpoved));
        await nacitajKnihy();
    } catch (chyba) {
        zobrazSpravu(chyba.message);
    }
}

function zmenFilter() {
    ulozFilter();
    nacitajKnihy();
}

hladatInput.addEventListener('input', zmenFilter);
zoraditSelect.addEventListener('change', zmenFilter);
smerSelect.addEventListener('change', zmenFilter);
document.getElementById('resetFilterBtn').addEventListener('click', function () {
   hladatInput.value = '';
   zoraditSelect.value = 'cena';
   smerSelect.value = 'ASC';
   zmenFilter();
});

obnovFilter();
nacitajKnihy();
