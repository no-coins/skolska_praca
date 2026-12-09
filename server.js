require('dotenv').config();

const express = require('express');
const mysql = require('mysql2');
const bcrypt = require('bcryptjs');
const path = require('path');
const crypto = require('crypto');
const cors = require('cors');

const nodeEnv = process.env.NODE_ENV || 'development';
const isProduction = nodeEnv === 'production';
const port = process.env.PORT === undefined ? 3000 : Number(process.env.PORT);

function nacitajPort(hodnota, predvolena, nazov) {
    const portCislo = hodnota === undefined ? predvolena : Number(hodnota);
    if (!Number.isInteger(portCislo) || portCislo < 1 || portCislo > 65535) {
        throw new Error(nazov + ' musí byť celé číslo od 1 do 65535');
    }
    return portCislo;
}

if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT musí byť celé číslo od 1 do 65535');
}

const mysqlPort = nacitajPort(process.env.MYSQL_PORT, 3306, 'MYSQL_PORT');
const corsOriginValue = process.env.CORS_ORIGIN || 'http://localhost:' + port;
let corsOrigin;
try {
    const parsedOrigin = new URL(corsOriginValue);
    if (
        !['http:', 'https:'].includes(parsedOrigin.protocol) ||
        parsedOrigin.username ||
        parsedOrigin.password ||
        parsedOrigin.pathname !== '/' ||
        parsedOrigin.search ||
        parsedOrigin.hash
    ) {
        throw new Error();
    }
    corsOrigin = parsedOrigin.origin;
} catch (chyba) {
    throw new Error('CORS_ORIGIN musí byť platný origin (napr. https://example.com)');
}

if (isProduction && !process.env.COOKIE_SECRET) {
    throw new Error('V produkcii musí byť nastavená premenná COOKIE_SECRET');
}

const app = express();
app.use(cors({origin: corsOrigin, credentials: true}));
app.use(express.json());
const cookieParser = require('cookie-parser');
const cookieSecret = process.env.COOKIE_SECRET || crypto.randomBytes(32).toString('hex');
app.use(cookieParser(cookieSecret));

const db = mysql.createPool({
    host: process.env.MYSQL_HOST || 'localhost',
    port: mysqlPort,
    user: process.env.MYSQL_USER || 'root',
    password: process.env.MYSQL_PASSWORD || '',
    database: process.env.MYSQL_DATABASE || 'kniznica_db',
    waitForConnections: true,
    connectionLimit: 10
});

app.get('/health', function (req, res) {
    db.query('SELECT 1', function (chyba) {
        if (chyba) {
            console.error('Health check databázy zlyhal:', chyba);
            return res.status(503).json({status: 'error', database: 'unavailable'});
        }
        res.status(200).json({status: 'ok', database: 'connected'});
    });
});

db.getConnection(function (chyba, connection) {
    if (chyba) {
        console.error('Chyba databázy:', chyba);
    } else {
        console.log('Databáza je pripojená');
        connection.release();
    }
});

app.use(express.static(__dirname));

function spracujKnihu(body) {
    if (!body || typeof body !== 'object') return null;

    const nazov = typeof body.nazov === 'string' ? body.nazov.trim() : '';
    const autor = typeof body.autor === 'string' ? body.autor.trim() : '';
    const rok = Number(body.rok);
    const cena = Number(body.cena);
    const kategoria = typeof body.kategoria === 'string' && body.kategoria.trim()
        ? body.kategoria.trim()
        : 'Beletria';

    if (
        !nazov ||
        nazov.length > 150 ||
        !autor ||
        autor.length > 120 ||
        kategoria.length > 50 ||
        body.rok === undefined ||
        body.rok === null ||
        String(body.rok).trim() === '' ||
        !Number.isInteger(rok) ||
        rok <= 0 ||
        body.cena === undefined ||
        body.cena === null ||
        String(body.cena).trim() === '' ||
        !Number.isFinite(cena) ||
        cena < 0
    ) {
        return null;
    }

    return {nazov: nazov, autor: autor, rok: rok, cena: cena, kategoria: kategoria};
}

function spracujId(hodnota) {
    const id = Number(hodnota);
    return Number.isInteger(id) && id > 0 ? id : null;
}

function spracujCenu(hodnota) {
    if (
        hodnota === undefined ||
        hodnota === null ||
        String(hodnota).trim() === ''
    ) {
        return null;
    }
    const cena = Number(hodnota);
    return Number.isFinite(cena) && cena >= 0 ? cena : null;
}

function chybaApi(status, sprava) {
    const chyba = new Error(sprava);
    chyba.status = status;
    return chyba;
}

async function vykonajTransakciu(akcia) {
    const connection = await new Promise(function (resolve, reject) {
        db.getConnection(function (chyba, pripojenie) {
            if (chyba) reject(chyba);
            else resolve(pripojenie);
        });
    });
    const connectionPromise = connection.promise();

    try {
        await connectionPromise.beginTransaction();
        const vysledok = await akcia(connectionPromise);
        await connectionPromise.commit();
        return vysledok;
    } catch (chyba) {
        try {
            await connectionPromise.rollback();
        } catch (chybaRollback) {
            console.error('Chyba pri vrátení databázovej transakcie:', chybaRollback);
        }
        throw chyba;
    } finally {
        connection.release();
    }
}

function prihlasenyPouzivatelId(req) {
    return spracujId(req.signedCookies.user_id);
}

app.get(['/api/knihy', '/knihy'], function (req, res) {
    const hladat = typeof req.query.hladat === 'string' ? req.query.hladat.trim() : '';
    const zoradit = typeof req.query.zoradit === 'string' ? req.query.zoradit : 'cena';
    const smer = req.query.smer === 'DESC' ? 'DESC' : 'ASC';
    const povoleneStlpce = ['id', 'nazov', 'autor', 'rok', 'cena'];
    const stlpec = povoleneStlpce.includes(zoradit) ? zoradit : 'cena';
    let sql = 'SELECT * FROM knihy';
    const parametre = [];

    if (hladat !== '') {
        sql += ' WHERE nazov LIKE ? OR autor LIKE ?';
        parametre.push(`%${hladat}%`, `%${hladat}%`);
    }
    sql += ` ORDER BY ${stlpec} ${smer}`;

    db.query(sql, parametre, function (chyba, knihy) {
        if (chyba) return res.status(500).send('Chyba SQL');
        res.json(knihy);
    });
});

app.post(['/api/knihy', '/knihy'], function (req, res) {
    const kniha = spracujKnihu(req.body);
    if (!kniha) {
        res.status(400).send('Neplatné údaje');
        return;
    }

    const sql = 'INSERT INTO knihy (nazov, autor, rok, cena, kategoria) VALUES (?, ?, ?, ?, ?)';
    db.query(sql, [kniha.nazov, kniha.autor, kniha.rok, kniha.cena, kniha.kategoria], function (chyba) {
        if (chyba) res.status(500).send('Chyba pridania');
        else res.send('Pridané');
    });
});

app.patch(['/api/knihy/:id/cena', '/knihy/:id/cena'], function (req, res) {
    const id = spracujId(req.params.id);
    const cena = spracujCenu(req.body && req.body.cena);
    if (id === null || cena === null) {
        res.status(400).send('Neplatné údaje');
        return;
    }

    db.query('SELECT id FROM knihy WHERE id = ?', [id], function (chyba, knihy) {
        if (chyba) {
            res.status(500).send('Chyba kontroly knihy');
        } else if (knihy.length === 0) {
            res.status(404).send('Kniha neexistuje');
        } else {
            db.query('UPDATE knihy SET cena = ? WHERE id = ?', [cena, id], function (chybaUpdate) {
                if (chybaUpdate) res.status(500).send('Chyba ceny');
                else res.send('Cena zmenená');
            });
        }
    });
});

app.put(['/api/knihy/:id', '/knihy/:id'], function (req, res) {
    const id = spracujId(req.params.id);
    const kniha = spracujKnihu(req.body);
    if (id === null || !kniha) {
        res.status(400).send('Neplatné údaje');
        return;
    }

    db.query('SELECT id FROM knihy WHERE id = ?', [id], function (chyba, knihy) {
        if (chyba) {
            res.status(500).send('Chyba kontroly knihy');
        } else if (knihy.length === 0) {
            res.status(404).send('Kniha neexistuje');
        } else {
            const sql = 'UPDATE knihy SET nazov = ?, autor = ?, rok = ?, cena = ?, kategoria = ? WHERE id = ?';
            db.query(sql, [kniha.nazov, kniha.autor, kniha.rok, kniha.cena, kniha.kategoria, id], function (chybaUpdate) {
                if (chybaUpdate) res.status(500).send('Chyba úpravy knihy');
                else res.send('Kniha upravená');
            });
        }
    });
});

app.delete(['/api/knihy/:id', '/knihy/:id'], function (req, res) {
    const id = spracujId(req.params.id);
    if (id === null) {
        res.status(400).send('Neplatné ID knihy');
        return;
    }

    db.query('SELECT id FROM knihy WHERE id = ?', [id], function (chyba, knihy) {
        if (chyba) {
            res.status(500).send('Chyba kontroly knihy');
        } else if (knihy.length === 0) {
            res.status(404).send('Kniha neexistuje');
        } else {
            db.query(
                'SELECT id FROM vypozicky WHERE kniha_id = ? AND vratena = 0 LIMIT 1',
                [id],
                function (chybaVypoziciek, vypozicky) {
                    if (chybaVypoziciek) return res.status(500).send('Chyba kontroly výpožičiek');
                    if (vypozicky.length > 0) {
                        return res.status(409).send('Knihu s aktívnou výpožičkou nie je možné vymazať');
                    }
                    db.query('DELETE FROM knihy WHERE id = ?', [id], function (chybaDelete) {
                        if (chybaDelete) res.status(500).send('Chyba vymazania');
                        else res.send('Vymazané');
                    });
                }
            );
        }
    });
});

app.get('/api/pouzivatelia', function (req, res) {
    const sql = 'SELECT id, meno, email FROM pouzivatelia ORDER BY id ASC';
    db.query(sql, function (chyba, pouzivatelia) {
        if (chyba) return res.status(500).send('Chyba SQL');
        res.json(pouzivatelia);
    });
});

app.post('/api/pouzivatelia', async function (req, res) {
    const body = req.body || {};
    const meno = typeof body.meno === 'string' ? body.meno.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim() : '';
    const heslo = typeof body.heslo === 'string' ? body.heslo : '';

    if (!meno || !email || !heslo) {
        return res.status(400).send('Vyplňte meno, e-mail aj heslo');
    }
    if (heslo.length < 6) {
        return res.status(400).send('Heslo musí mať aspoň 6 znakov');
    }

    try {
        const hesloHash = await bcrypt.hash(heslo, 10);
        const sql = 'INSERT INTO pouzivatelia (meno, email, heslo_hash) VALUES (?, ?, ?)';
        db.query(sql, [meno, email, hesloHash], function (chyba) {
            if (chyba) {
                if (chyba.code === 'ER_DUP_ENTRY') {
                    return res.status(409).send('Používateľ s týmto e-mailom už existuje');
                }
                return res.status(500).send('Chyba SQL');
            }
            res.status(201).send('Používateľ bol úspešne zaregistrovaný');
        });
    } catch (chyba) {
        res.status(500).send('Chyba pri spracovaní hesla');
    }
});

app.delete('/api/pouzivatelia/:id', function (req, res) {
    const id = spracujId(req.params.id);
    if (id === null) return res.status(400).send('Neplatné ID používateľa');

    const sql = 'DELETE FROM pouzivatelia WHERE id = ?';
    db.query(sql, [id], function (chyba, vysledok) {
        if (chyba) return res.status(500).send('Chyba SQL');
        if (!vysledok.affectedRows) return res.sendStatus(404);
        res.send('Používateľ vymazaný');
    });
});

app.post('/api/prihlasenie', function (req, res) {
    const body = req.body || {};
    const email = typeof body.email === 'string' ? body.email.trim() : '';
    const heslo = typeof body.heslo === 'string' ? body.heslo : '';

    if (!email || !heslo) {
        return res.status(400).json({sprava: 'Zadajte e-mail aj heslo'});
    }

    const sql = 'SELECT * FROM pouzivatelia WHERE email = ?';
    db.query(sql, [email], async function (chyba, vysledok) {
        if (chyba) return res.status(500).json({sprava: 'Chyba SQL'});
        if (vysledok.length === 0) {
            return res.status(401).json({sprava: 'Nesprávny e-mail alebo heslo'});
        }

        try {
            const pouzivatel = vysledok[0];
            const zhoda = await bcrypt.compare(heslo, pouzivatel.heslo_hash);
            if (!zhoda) {
                return res.status(401).json({sprava: 'Nesprávny e-mail alebo heslo'});
            }

            res.cookie('user_id', String(pouzivatel.id), {
                httpOnly: true,
                sameSite: 'lax',
                secure: isProduction,
                maxAge: 3600000,
                path: '/',
                signed: true
            });
            res.json({
                sprava: 'Prihlásenie úspešné',
                pouzivatel: {
                    id: pouzivatel.id,
                    meno: pouzivatel.meno,
                    email: pouzivatel.email
                }
            });
        } catch (chybaHesla) {
            res.status(500).json({sprava: 'Chyba pri overovaní hesla'});
        }
    });
});

app.get('/api/me', function (req, res) {
    const rawUserId = req.cookies.user_id;
    const userId = spracujId(req.signedCookies.user_id);
    if (userId === null || rawUserId !== undefined) {
        return res.status(401).json({prihlaseny: false});
    }

    const sql = 'SELECT id, meno, email FROM pouzivatelia WHERE id = ?';
    db.query(sql, [userId], function (chyba, vysledok) {
        if (chyba) return res.status(500).json({sprava: 'Chyba SQL'});
        if (vysledok.length === 0) {
            return res.status(401).json({prihlaseny: false});
        }
        res.json({prihlaseny: true, pouzivatel: vysledok[0]});
    });
});

app.post('/api/odhlasenie', function (req, res) {
    res.clearCookie('user_id', {
        httpOnly: true,
        sameSite: 'lax',
        secure: isProduction,
        path: '/'
    });
    res.json({sprava: 'Odhlásenie úspešné'});
});

app.post('/api/vypozicky', async function (req, res) {
    const pouzivatelId = prihlasenyPouzivatelId(req);
    if (pouzivatelId === null) {
        return res.status(401).json({sprava: 'Na požičanie knihy sa musíte prihlásiť'});
    }

    const knihaId = spracujId(req.body && req.body.kniha_id);
    if (knihaId === null) {
        return res.status(400).json({sprava: 'Neplatné ID knihy'});
    }
    const poznamka = typeof req.body.poznamka === 'string' ? req.body.poznamka.trim() : '';
    if (poznamka.length > 200) {
        return res.status(400).json({sprava: 'Poznámka môže mať najviac 200 znakov'});
    }

    try {
        const vypozickaId = await vykonajTransakciu(async function (connection) {
            const [zmenaSkladu] = await connection.execute(
                'UPDATE knihy SET pocet_kusov = pocet_kusov - 1 WHERE id = ? AND pocet_kusov > 0',
                [knihaId]
            );
            if (zmenaSkladu.affectedRows === 0) {
                const [knihy] = await connection.execute(
                    'SELECT id FROM knihy WHERE id = ?',
                    [knihaId]
                );
                if (knihy.length === 0) throw chybaApi(404, 'Kniha neexistuje');
                throw chybaApi(409, 'Kniha momentálne nie je dostupná');
            }

            const [vysledok] = await connection.execute(
                'INSERT INTO vypozicky (pouzivatel_id, kniha_id, datum_vypozicky, poznamka) VALUES (?, ?, CURDATE(), ?)',
                [pouzivatelId, knihaId, poznamka || null]
            );
            return vysledok.insertId;
        });
        res.status(201).json({sprava: 'Kniha bola požičaná', vypozickaId: vypozickaId});
    } catch (chyba) {
        if (chyba.status) return res.status(chyba.status).json({sprava: chyba.message});
        console.error('Chyba pri vytváraní výpožičky:', chyba);
        res.status(500).json({sprava: 'Výpožičku sa nepodarilo uložiť'});
    }
});

app.patch('/api/vypozicky/:id/vratit', async function (req, res) {
    const pouzivatelId = prihlasenyPouzivatelId(req);
    if (pouzivatelId === null) {
        return res.status(401).json({sprava: 'Na vrátenie knihy sa musíte prihlásiť'});
    }

    const vypozickaId = spracujId(req.params.id);
    if (vypozickaId === null) {
        return res.status(400).json({sprava: 'Neplatné ID výpožičky'});
    }

    try {
        await vykonajTransakciu(async function (connection) {
            const [vypozicky] = await connection.execute(
                'SELECT kniha_id, vratena FROM vypozicky WHERE id = ? AND pouzivatel_id = ? FOR UPDATE',
                [vypozickaId, pouzivatelId]
            );
            if (vypozicky.length === 0) throw chybaApi(404, 'Výpožička neexistuje');
            if (Number(vypozicky[0].vratena) === 1) {
                throw chybaApi(409, 'Kniha už bola vrátená');
            }

            await connection.execute(
                'UPDATE vypozicky SET vratena = TRUE WHERE id = ? AND pouzivatel_id = ?',
                [vypozickaId, pouzivatelId]
            );
            const [zmenaSkladu] = await connection.execute(
                'UPDATE knihy SET pocet_kusov = pocet_kusov + 1 WHERE id = ?',
                [vypozicky[0].kniha_id]
            );
            if (zmenaSkladu.affectedRows === 0) {
                throw chybaApi(409, 'Kniha už v databáze neexistuje');
            }
        });
        res.json({sprava: 'Kniha bola vrátená'});
    } catch (chyba) {
        if (chyba.status) return res.status(chyba.status).json({sprava: chyba.message});
        console.error('Chyba pri vracaní výpožičky:', chyba);
        res.status(500).json({sprava: 'Výpožičku sa nepodarilo vrátiť'});
    }
});

app.delete('/api/vypozicky/vratene', function (req, res) {
    const pouzivatelId = prihlasenyPouzivatelId(req);
    if (pouzivatelId === null) {
        return res.status(401).json({sprava: 'Na vymazanie výpožičky sa musíte prihlásiť'});
    }

    db.query(
        'DELETE FROM vypozicky WHERE pouzivatel_id = ? AND vratena = TRUE',
        [pouzivatelId],
        function (chyba, vysledok) {
            if (chyba) {
                console.error('Chyba pri mazaní výpožičky:', chyba);
                return res.status(500).json({sprava: 'Výpožičku sa nepodarilo vymazať'});
            }
            res.json({sprava: 'Počet vymazaných záznamov: ' + vysledok.affectedRows});
        }
    );
});

const vystupySql = {
    'lacne-dostupne': `
        SELECT id, nazov, autor, cena, pocet_kusov
        FROM knihy
        WHERE pocet_kusov > 0 AND cena <= 15.00
        ORDER BY cena ASC
    `,
    'tolkien-herbert': `
        SELECT id, nazov, autor, rok, cena
        FROM knihy
        WHERE (autor LIKE '%Tolkien%' OR autor LIKE '%Herbert%') AND rok > 1950
        ORDER BY rok ASC
    `,
    'scifi-fantasy-obdobie': `
        SELECT nazov, autor, kategoria, rok, cena
        FROM knihy
        WHERE kategoria IN ('Sci-Fi', 'Fantasy') AND rok BETWEEN 1935 AND 1985
        ORDER BY kategoria ASC, cena DESC
    `,
    'rizikove-vypozicky': `
        SELECT id, pouzivatel_id, kniha_id, datum_vypozicky, poznamka
        FROM vypozicky
        WHERE vratena = FALSE
          AND (poznamka IS NOT NULL OR datum_vypozicky < '2026-11-20')
        ORDER BY datum_vypozicky ASC
    `,
    'moje-vypozicky': `
        SELECT v.id AS vypozicka_id, k.nazov, k.autor, v.datum_vypozicky, v.vratena
        FROM vypozicky v
        JOIN knihy k ON v.kniha_id = k.id
        WHERE v.pouzivatel_id = ?
        ORDER BY v.vratena ASC, v.datum_vypozicky DESC
    `
};

app.get('/api/vystupy/:typ', function (req, res) {
    if (!Object.prototype.hasOwnProperty.call(vystupySql, req.params.typ)) {
        return res.status(400).json({sprava: 'Neznámy typ výstupu'});
    }
    const sql = vystupySql[req.params.typ];

    const parametre = [];
    if (req.params.typ === 'moje-vypozicky') {
        const pouzivatelId = prihlasenyPouzivatelId(req);
        if (pouzivatelId === null) {
            return res.status(401).json({sprava: 'Na zobrazenie výpožičiek sa musíte prihlásiť'});
        }
        parametre.push(pouzivatelId);
    }

    db.query(sql, parametre, function (chyba, vysledky) {
        if (chyba) {
            console.error('Chyba SQL výstupu:', chyba);
            return res.status(500).json({sprava: 'SQL výstup sa nepodarilo načítať'});
        }
        res.json(vysledky);
    });
});

app.use(function (req, res) {
    res.status(404).sendFile(path.join(__dirname, '404.html'));
});

app.use(function (chyba, req, res, next) {
    console.error('Chyba požiadavky:', chyba);
    if (res.headersSent) return next(chyba);

    const status = Number.isInteger(chyba.status) && chyba.status >= 400 && chyba.status < 600
        ? chyba.status
        : 500;
    res.status(status).json({
        sprava: isProduction ? 'Interná chyba servera' : chyba.message
    });
});

app.listen(port, function () {
    console.log('Server: http://localhost:' + port);
});
