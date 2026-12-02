const prihlasenieForm = document.getElementById("prihlasenieForm");
const vysledokEl = document.getElementById("vysledok");

function zobrazPouzivatela(pouzivatel) {
    vysledokEl.innerHTML = "";
    prihlasenieForm.hidden = true;

    const info = document.createElement("p");
    info.style.color = "green";
    info.textContent = `Prihlásený používateľ: ${pouzivatel.meno} (${pouzivatel.email})`;

    const odhlasitBtn = document.createElement("button");
    odhlasitBtn.type = "button";
    odhlasitBtn.textContent = "Odhlásiť sa";
    odhlasitBtn.onclick = async function () {
        odhlasitBtn.disabled = true;
        try {
            const odpoved = await fetch("/api/odhlasenie", { method: "POST" });
            if (!odpoved.ok) throw new Error("Odhlásenie sa nepodarilo.");
            window.location.reload();
        } catch (chyba) {
            odhlasitBtn.disabled = false;
            zobrazChybu(chyba.message);
        }
    };

    vysledokEl.appendChild(info);
    vysledokEl.appendChild(odhlasitBtn);
}

function zobrazChybu(sprava) {
    vysledokEl.innerHTML = "";
    const chyba = document.createElement("p");
    chyba.style.color = "red";
    chyba.textContent = sprava;
    vysledokEl.appendChild(chyba);
}

async function nacitajPrihlasenehoPouzivatela() {
    try {
        const odpoved = await fetch("/api/me");
        if (odpoved.status === 401) return;
        if (!odpoved.ok) throw new Error("Stav prihlásenia sa nepodarilo načítať.");
        const data = await odpoved.json();
        if (data.prihlaseny) zobrazPouzivatela(data.pouzivatel);
    } catch (chyba) {
        zobrazChybu(chyba.message);
    }
}

prihlasenieForm.addEventListener("submit", async function (event) {
    event.preventDefault();
    const udaje = {
        email: document.getElementById("email").value,
        heslo: document.getElementById("heslo").value
    };

    try {
        const odpoved = await fetch("/api/prihlasenie", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(udaje)
        });
        const data = await odpoved.json();

        if (!odpoved.ok) {
            zobrazChybu(data.sprava || "Prihlásenie sa nepodarilo.");
            return;
        }

        prihlasenieForm.reset();
        window.location.reload();
    } catch (chyba) {
        zobrazChybu("Server nie je dostupný. Skúste to znova.");
    }
});

nacitajPrihlasenehoPouzivatela();
