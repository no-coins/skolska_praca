const infoEl = document.getElementById('vystupInfo');
const theadEl = document.getElementById('vystupHead');
const tbodyEl = document.getElementById('vystupBody');
const vystupStorageKey = 'poslednyVystup';
const vystupTlacidla = Array.from(
    document.querySelectorAll('#vystupyTlacidla button')
);

async function precitajChybu(odpoved) {
    const text = await odpoved.text();
    try {
        const data = JSON.parse(text);
        return data.sprava || text;
    } catch (chyba) {
        return text;
    }
}

async function nacitajVystup(typ, nazovZostavy) {
    localStorage.setItem(vystupStorageKey, JSON.stringify({
        typ: typ,
        nazovZostavy: nazovZostavy
    }));
    infoEl.textContent = 'Načítavam zostavu…';
    theadEl.replaceChildren();
    tbodyEl.replaceChildren();

    try {
        const odpoved = await fetch('/api/vystupy/' + encodeURIComponent(typ));
        if (!odpoved.ok) {
            throw new Error(await precitajChybu(odpoved));
        }

        const data = await odpoved.json();
        if (!Array.isArray(data)) {
            throw new Error('Server vrátil neplatný formát výstupu');
        }

        infoEl.textContent = `Zostava: ${nazovZostavy} | Počet záznamov: ${data.length}`;
        if (data.length === 0) return;

        const stlpce = Object.keys(data[0]);
        const riadokHlavicky = document.createElement('tr');
        stlpce.forEach(function (stlpec) {
            const bunka = document.createElement('th');
            bunka.textContent = stlpec;
            riadokHlavicky.appendChild(bunka);
        });
        if (typ === 'moje-vypozicky') {
            const akcieHlavicka = document.createElement('th');
            akcieHlavicka.textContent = 'Akcie';
            riadokHlavicky.appendChild(akcieHlavicka);
        }
        theadEl.appendChild(riadokHlavicky);

        let vymazatVratenePridane = false;
        data.forEach(function (zaznam) {
            const riadok = document.createElement('tr');
            stlpce.forEach(function (stlpec) {
                const bunka = document.createElement('td');
                const hodnota = zaznam[stlpec];
                bunka.textContent = hodnota === null || hodnota === undefined
                    ? 'NULL'
                    : String(hodnota);
                riadok.appendChild(bunka);
            });

            if (typ === 'moje-vypozicky') {
                const akcieBunka = document.createElement('td');

                if (Number(zaznam.vratena) === 0) {
                    const vratitBtn = document.createElement('button');
                    vratitBtn.type = 'button';
                    vratitBtn.textContent = 'Vrátiť';
                    vratitBtn.addEventListener('click', async function () {
                        await vykonajAkciuVypozicky(
                            `/api/vypozicky/${zaznam.vypozicka_id}/vratit`,
                            'PATCH',
                            typ,
                            nazovZostavy
                        );
                    });
                    akcieBunka.appendChild(vratitBtn);
                } else if (!vymazatVratenePridane) {
                    const vymazatBtn = document.createElement('button');
                    vymazatBtn.type = 'button';
                    vymazatBtn.textContent = 'Vymazať všetky vrátené';
                    vymazatBtn.addEventListener('click', async function () {
                        if (!confirm('Vymazať všetky vrátené výpožičky?')) return;
                        await vykonajAkciuVypozicky(
                            '/api/vypozicky/vratene',
                            'DELETE',
                            typ,
                            nazovZostavy
                        );
                    });
                    akcieBunka.appendChild(vymazatBtn);
                    vymazatVratenePridane = true;
                }

                riadok.appendChild(akcieBunka);
            }
            tbodyEl.appendChild(riadok);
        });
    } catch (chyba) {
        infoEl.textContent = chyba.message;
    }
}

async function vykonajAkciuVypozicky(url, metoda, typ, nazovZostavy) {
    try {
        const odpoved = await fetch(url, {method: metoda});
        const sprava = await precitajChybu(odpoved);
        if (!odpoved.ok) throw new Error(sprava);
        await nacitajVystup(typ, nazovZostavy);
    } catch (chyba) {
        infoEl.textContent = chyba.message;
    }
}

vystupTlacidla.forEach(function (tlacidlo) {
    tlacidlo.addEventListener('click', function () {
        nacitajVystup(tlacidlo.dataset.typ, tlacidlo.textContent);
    });
});

const ulozenyVystupText = localStorage.getItem(vystupStorageKey);
if (ulozenyVystupText) {
    try {
        const ulozenyVystup = JSON.parse(ulozenyVystupText);
        const tlacidlo = vystupTlacidla.find(function (prvok) {
            return prvok.dataset.typ === ulozenyVystup.typ;
        });
        if (tlacidlo && typeof ulozenyVystup.nazovZostavy === 'string') {
            nacitajVystup(ulozenyVystup.typ, ulozenyVystup.nazovZostavy);
        } else {
            localStorage.removeItem(vystupStorageKey);
        }
    } catch (chyba) {
        localStorage.removeItem(vystupStorageKey);
    }
}
