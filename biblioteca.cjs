const { DatabaseSync } = require('node:sqlite')

function biblioteca(file, now = Date.now) {
  const db = new DatabaseSync(file)
  db.exec(`
    CREATE TABLE IF NOT EXISTS juegos(id INTEGER PRIMARY KEY, titulo TEXT UNIQUE COLLATE NOCASE);
    CREATE TABLE IF NOT EXISTS aventuras(id INTEGER PRIMARY KEY, juego INTEGER REFERENCES juegos,
      nombre TEXT, UNIQUE(juego,nombre));
    CREATE TABLE IF NOT EXISTS recuerdos(id INTEGER PRIMARY KEY, aventura INTEGER REFERENCES aventuras,
      fecha INTEGER, nota TEXT, foto TEXT);
    CREATE TABLE IF NOT EXISTS sesiones(id INTEGER PRIMARY KEY, aventura INTEGER REFERENCES aventuras,
      inicio INTEGER, fin INTEGER);
    CREATE UNIQUE INDEX IF NOT EXISTS activa ON sesiones((1)) WHERE fin IS NULL;
  `)
  const run = (sql,...args) => db.prepare(sql).run(...args)
  function texto(s,max=80) {
    if(typeof s !== 'string' || !s.trim() || s.length>max) throw Error('Revisa el texto')
    return s.trim()
  }
  function nueva(juego,nombre){
    return run('INSERT INTO aventuras(juego,nombre) VALUES(?,?)',juego,texto(nombre)).lastInsertRowid
  }
  return {
    crear(titulo,nombre){
      db.exec('BEGIN')
      try {
        const id = nueva(run('INSERT INTO juegos(titulo) VALUES(?)',texto(titulo)).lastInsertRowid,nombre)
        db.exec('COMMIT')
        return id
      } catch(e){ db.exec('ROLLBACK'); throw e }
    },
    nueva,
    guardar(id,nota,foto){
      if(foto && (typeof foto !== 'string' || foto.length>4000000 || !foto.startsWith('data:image/jpeg;base64,'))) throw Error('Imagen inválida')
      run('INSERT INTO recuerdos(aventura,fecha,nota,foto) VALUES(?,?,?,?)',id,now(),foto && !nota.trim()?'':texto(nota,2000),foto||null)
    },
    iniciar(id){run('INSERT INTO sesiones(aventura,inicio) VALUES(?,?)',id,now())},
    terminar(id){run('UPDATE sesiones SET fin=max(inicio,?) WHERE aventura=? AND fin IS NULL',now(),id)},
    lista(){
      return db.prepare(`SELECT a.*,j.titulo,
        (SELECT sum(fin-inicio) FROM sesiones WHERE aventura=a.id) AS tiempo,
        (SELECT inicio FROM sesiones WHERE aventura=a.id AND fin IS NULL) AS inicio
        FROM aventuras a JOIN juegos j ON j.id=a.juego ORDER BY j.id DESC,a.id DESC`).all()
    },
    album(id){return db.prepare('SELECT * FROM recuerdos WHERE aventura=? ORDER BY id DESC').all(id)},
    cerrar(){db.close()}
  }
}
module.exports = biblioteca
