async function nacitajTopbar() {
    const kontajner = document.getElementById('topbar');
    if (!kontajner) return;

    try {
        const odpoved = await fetch('./topbar.html');
        if (!odpoved.ok) {
            throw new Error('Navigáciu sa nepodarilo načítať');
        }
        kontajner.innerHTML = await odpoved.text();
        inicializujStav();
    } catch (chyba) {
        console.error(chyba);
        kontajner.textContent = 'Navigáciu sa nepodarilo načítať.';
    }
}

function inicializujStav() {
    const ulozenaTema = localStorage.getItem('tema');
    const temaBtn = document.getElementById('temaBtn');

    if (ulozenaTema === 'dark') {
        document.body.classList.add('dark-mode');
    }

    if (temaBtn) {
        function obnovTextTlacidla() {
            temaBtn.textContent = document.body.classList.contains('dark-mode')
                ? 'Svetlý režim'
                : 'Tmavý režim';
        }

        obnovTextTlacidla();
        temaBtn.addEventListener('click', function () {
            document.body.classList.toggle('dark-mode');
            const jeTmavy = document.body.classList.contains('dark-mode');
            localStorage.setItem('tema', jeTmavy ? 'dark' : 'light');
            obnovTextTlacidla();
        });
    }

    nacitajStavPrihlasenia();
}

async function nacitajStavPrihlasenia() {
    const stavEl = document.getElementById('stavPrihlasenia');
    if (!stavEl) return;

    try {
        const odpoved = await fetch('/api/me');
        if (odpoved.status === 401) {
            const odkaz = document.createElement('a');
            odkaz.href = '/prihlasenie.html';
            odkaz.textContent = 'Neprihlásený';
            stavEl.replaceChildren(odkaz);
            return;
        }
        if (!odpoved.ok) {
            throw new Error('Stav prihlásenia sa nepodarilo načítať');
        }

        const data = await odpoved.json();
        stavEl.replaceChildren();
        const meno = document.createElement('strong');
        meno.textContent = data.pouzivatel.meno;
        stavEl.append('Prihlásený: ', meno, ' ');

        const odhlasitBtn = document.createElement('button');
        odhlasitBtn.type = 'button';
        odhlasitBtn.textContent = 'Odhlásiť';
        odhlasitBtn.addEventListener('click', async function () {
            odhlasitBtn.disabled = true;
            try {
                const odpovedOdhlasenia = await fetch('/api/odhlasenie', {
                    method: 'POST'
                });
                if (!odpovedOdhlasenia.ok) {
                    throw new Error('Odhlásenie sa nepodarilo');
                }
                window.location.reload();
            } catch (chyba) {
                odhlasitBtn.disabled = false;
                console.error(chyba);
                stavEl.textContent = chyba.message;
            }
        });
        stavEl.appendChild(odhlasitBtn);
    } catch (chyba) {
        console.error(chyba);
        stavEl.textContent = 'Stav prihlásenia sa nepodarilo načítať.';
    }
}

nacitajTopbar();
