// Fichier généré par outils/maj-sw.py — ne pas modifier à la main.
// Garde tout le jeu sur la tablette pour qu'il marche sans Internet.
//
// Mise à jour sans risque :
//  - la nouvelle version se prépare en silence, et ne sert qu'à la prochaine ouverture du jeu
//    (jamais au milieu d'une partie : pas de mélange de l'ancienne et de la nouvelle version) ;
//  - seuls les fichiers qui ont changé sont téléchargés (les autres sont repris de la version d'avant) ;
//  - les fichiers sont toujours redemandés au site, jamais une vieille copie gardée par le navigateur ;
//  - si la mise à jour est coupée (plus d'Internet, jeu fermé), l'ancienne version reste intacte
//    et la mise à jour recommence la fois suivante.
const VERSION = 'petits-ateliers-f9f0e2c3cc';
const FICHIERS = {
 "./": "2912416fa560",
 "CREDITS.md": "e75f5427d62c",
 "atelier.html": "45f9232d4cb3",
 "chamboule.html": "60a43ce83ede",
 "index.html": "2912416fa560",
 "manifest.webmanifest": "cba289cace4b",
 "vehicules.html": "0ea0643cab33",
 "assets/musique/accueil.mp3": "6f735f4b6bdc",
 "assets/musique/atelier.mp3": "6c526ae61328",
 "assets/musique/chamboule.mp3": "4d23131e3813",
 "assets/musique/vehicules.mp3": "cfe74a261c6c",
 "assets/musique/victoire.mp3": "f88953f43059",
 "assets/voix/accueil_atelier.mp3": "73356dca2371",
 "assets/voix/accueil_bonjour.mp3": "4207c4d22862",
 "assets/voix/accueil_chamboule.mp3": "0ac50752acf4",
 "assets/voix/accueil_vehicules.mp3": "dc40146679c5",
 "assets/voix/commun_bravo.mp3": "c9dc3f506446",
 "assets/voix/commun_essaie.mp3": "ec47e913592b",
 "assets/voix/m1_bon_marteau.mp3": "4f36e507df5c",
 "assets/voix/m1_bon_perceuse.mp3": "6600677e8f83",
 "assets/voix/m1_bon_tournevis_cruciforme.mp3": "fb17cfed984d",
 "assets/voix/m1_bon_tournevis_torx.mp3": "d5c23b1b37d6",
 "assets/voix/m1_casque.mp3": "c538dfb5f807",
 "assets/voix/m1_choix.mp3": "2d5e809d1420",
 "assets/voix/m1_choix_bateau.mp3": "9e7f08d6703b",
 "assets/voix/m1_choix_nichoir.mp3": "b3058b66f1ec",
 "assets/voix/m1_choix_voiture.mp3": "ba128c091f30",
 "assets/voix/m1_consigne_clouer.mp3": "15cca7507bb2",
 "assets/voix/m1_consigne_percer.mp3": "003d80610b46",
 "assets/voix/m1_consigne_visser_cruciforme.mp3": "8ff554a6e472",
 "assets/voix/m1_consigne_visser_torx.mp3": "81a03d89109b",
 "assets/voix/m1_debranche.mp3": "d50efad79481",
 "assets/voix/m1_debrancher.mp3": "87dd648329f6",
 "assets/voix/m1_etape_ok.mp3": "7c303fd46f61",
 "assets/voix/m1_fini_bateau.mp3": "7d1cd41a4f70",
 "assets/voix/m1_fini_nichoir.mp3": "37a822dbc05e",
 "assets/voix/m1_fini_voiture.mp3": "2e8036109e07",
 "assets/voix/m1_gants.mp3": "0b643027f58c",
 "assets/voix/m1_indice_clouer.mp3": "901936828fef",
 "assets/voix/m1_indice_percer.mp3": "b59111dc2dc3",
 "assets/voix/m1_indice_visser_cruciforme.mp3": "0472e515d8af",
 "assets/voix/m1_indice_visser_torx.mp3": "25f102b2148e",
 "assets/voix/m1_lunettes.mp3": "8aad5a89087d",
 "assets/voix/m1_nomme_marteau.mp3": "91dbca981270",
 "assets/voix/m1_nomme_perceuse.mp3": "41d26084991d",
 "assets/voix/m1_nomme_tournevis_cruciforme.mp3": "ad2d2d59f43c",
 "assets/voix/m1_nomme_tournevis_torx.mp3": "ab5bc8fe6e5d",
 "assets/voix/m1_non_marteau.mp3": "96ce97cdd431",
 "assets/voix/m1_non_perceuse.mp3": "ab61069600ac",
 "assets/voix/m1_non_tournevis_cruciforme.mp3": "e868d542f81e",
 "assets/voix/m1_non_tournevis_torx.mp3": "be97e1efdf8e",
 "assets/voix/m1_pose.mp3": "97773fd8ef44",
 "assets/voix/m1_poser.mp3": "be937364ca06",
 "assets/voix/m1_protege_ok.mp3": "297f00457c74",
 "assets/voix/m1_proteger.mp3": "bc8736b2a067",
 "assets/voix/m1_range.mp3": "e8258d18733a",
 "assets/voix/m1_ranger.mp3": "8b4eb50b1c2a",
 "assets/voix/m1_ranger_perceuse.mp3": "e54f47a5e3ac",
 "assets/voix/m1_secu_fin.mp3": "c8396feafdeb",
 "assets/voix/m1_secu_indice1.mp3": "8142ee64974c",
 "assets/voix/m1_secu_indice2.mp3": "78cc182aadb2",
 "assets/voix/m1_secu_indice3.mp3": "4d4834c6b2d1",
 "assets/voix/m1_secu_intro.mp3": "78a4bc9984ff",
 "assets/voix/m1_secu_oui.mp3": "2db0d2650ea6",
 "assets/voix/m1_secu_q1.mp3": "c3275a698a1e",
 "assets/voix/m1_secu_q2.mp3": "639ec17b99ce",
 "assets/voix/m1_secu_q3.mp3": "b69d33c8d17a",
 "assets/voix/m1_touche_clouer.mp3": "1344e9d539f6",
 "assets/voix/m1_touche_percer.mp3": "5fbb0e0adfd3",
 "assets/voix/m1_touche_visser.mp3": "ce579267cf47",
 "assets/voix/m2_bravo_10.mp3": "61fa11813276",
 "assets/voix/m2_bravo_3.mp3": "f314f04fc21e",
 "assets/voix/m2_bravo_6.mp3": "62002f72c592",
 "assets/voix/m2_consigne.mp3": "f1be48f636dd",
 "assets/voix/m2_difficile.mp3": "50e15a796b13",
 "assets/voix/m2_facile.mp3": "070f52f4eaeb",
 "assets/voix/m2_moyen.mp3": "2d317c3e2812",
 "assets/voix/m2_niveau.mp3": "26c502ed148e",
 "assets/voix/m2_nouvelle.mp3": "4443f5cd448b",
 "assets/voix/m2_surprise.mp3": "122f7473c000",
 "assets/voix/m3_aller_carriere.mp3": "8ccd28985b66",
 "assets/voix/m3_aller_champs.mp3": "ac03abfda92d",
 "assets/voix/m3_aller_chantier.mp3": "0b8248ffa97f",
 "assets/voix/m3_aller_ecole.mp3": "daca1ca308a0",
 "assets/voix/m3_aller_ferme.mp3": "5eda7392b98b",
 "assets/voix/m3_aller_garage.mp3": "b2d11b4a6ebe",
 "assets/voix/m3_aller_magasin.mp3": "5fe4ebb04ed8",
 "assets/voix/m3_aller_montagne.mp3": "3d3ab3d5efd1",
 "assets/voix/m3_aller_station.mp3": "ceaf2ae974ba",
 "assets/voix/m3_aller_ville.mp3": "1e4c0f50109b",
 "assets/voix/m3_bonjour.mp3": "cb53434646ef",
 "assets/voix/m3_bus_assis.mp3": "af6650f60536",
 "assets/voix/m3_bus_fin.mp3": "4ef50dae0eb4",
 "assets/voix/m3_bus_merci.mp3": "bc65611c0d4f",
 "assets/voix/m3_bus_monter.mp3": "2f204874af33",
 "assets/voix/m3_bus_monter_un.mp3": "c978e5ea766b",
 "assets/voix/m3_bus_porte.mp3": "8c36ac63f668",
 "assets/voix/m3_camion_charge.mp3": "29f69de9ed2b",
 "assets/voix/m3_camion_charger_briques.mp3": "4e71e33791c0",
 "assets/voix/m3_camion_charger_cailloux.mp3": "7fc7992847e2",
 "assets/voix/m3_camion_charger_planches.mp3": "97e49a4d434e",
 "assets/voix/m3_camion_fin.mp3": "4221478f1d84",
 "assets/voix/m3_camion_vide.mp3": "d0222aafd5e2",
 "assets/voix/m3_camion_vider.mp3": "e85f280b5226",
 "assets/voix/m3_cest_parti.mp3": "efb7df220033",
 "assets/voix/m3_choix.mp3": "d1bc9e8bf7d2",
 "assets/voix/m3_f1_feux.mp3": "cf65890a1dd6",
 "assets/voix/m3_f1_fin.mp3": "eb8bf90e3f33",
 "assets/voix/m3_f1_partez.mp3": "c574747c7fb0",
 "assets/voix/m3_f1_pneus.mp3": "c59a346c38a9",
 "assets/voix/m3_f1_sortie.mp3": "ad5baa368068",
 "assets/voix/m3_f1_stand.mp3": "037b3735391b",
 "assets/voix/m3_f1_stand_touche.mp3": "29050babbad4",
 "assets/voix/m3_feu_attend.mp3": "784a099aa229",
 "assets/voix/m3_feu_rouge.mp3": "af2b978b9b09",
 "assets/voix/m3_feu_vert.mp3": "0963581a446f",
 "assets/voix/m3_fleche.mp3": "b095d5b15a3e",
 "assets/voix/m3_installe.mp3": "f35bf01243c5",
 "assets/voix/m3_moto_fin.mp3": "730d180c052d",
 "assets/voix/m3_moto_maison.mp3": "6706a8c76237",
 "assets/voix/m3_moto_maison_ok.mp3": "349d2defb264",
 "assets/voix/m3_moto_meuh.mp3": "99a8d57a482e",
 "assets/voix/m3_moto_oiseau.mp3": "427c3520c1c9",
 "assets/voix/m3_moto_sapin.mp3": "595022282cce",
 "assets/voix/m3_moto_soleil.mp3": "0f71e914088d",
 "assets/voix/m3_moto_soleil_ok.mp3": "e8087732482d",
 "assets/voix/m3_moto_vache.mp3": "ddf589e07515",
 "assets/voix/m3_nom_bus.mp3": "604b3f61b01e",
 "assets/voix/m3_nom_camion.mp3": "691b49e241f5",
 "assets/voix/m3_nom_f1.mp3": "bb8f12f81f01",
 "assets/voix/m3_nom_moto.mp3": "1842d5550a6b",
 "assets/voix/m3_nom_pelleteuse.mp3": "6bc76341c54c",
 "assets/voix/m3_nom_pickup.mp3": "8c45c26a1edb",
 "assets/voix/m3_nom_voiture.mp3": "d6c9128a52fa",
 "assets/voix/m3_ok_casque.mp3": "8651b0dea305",
 "assets/voix/m3_ok_ceinture.mp3": "44a36a75fa0f",
 "assets/voix/m3_ok_gants.mp3": "0fb3e2c10ed1",
 "assets/voix/m3_oubli_casque.mp3": "956726c77ec2",
 "assets/voix/m3_oubli_ceinture.mp3": "bb9e3e3ea1d2",
 "assets/voix/m3_oubli_gants.mp3": "8ab43425f1c0",
 "assets/voix/m3_pelle_attention.mp3": "279817623be6",
 "assets/voix/m3_pelle_creuser.mp3": "4838d634b811",
 "assets/voix/m3_pelle_fin.mp3": "0b9efe71decc",
 "assets/voix/m3_pelle_tas.mp3": "9a4a8f23c988",
 "assets/voix/m3_pick_fin.mp3": "0af3bb177eed",
 "assets/voix/m3_pick_foin.mp3": "73a50fce9466",
 "assets/voix/m3_pick_legumes.mp3": "4f14b878f1c4",
 "assets/voix/m3_pick_livrer_foin.mp3": "1d3088257f75",
 "assets/voix/m3_pick_livrer_legumes.mp3": "5aef8ac8bac0",
 "assets/voix/m3_pick_merci.mp3": "7fed073cdfb9",
 "assets/voix/m3_pick_meuh.mp3": "4672b0a3884c",
 "assets/voix/m3_pietons.mp3": "e43b538f0c88",
 "assets/voix/m3_repartir.mp3": "91ce038689dc",
 "assets/voix/m3_secu_casque.mp3": "b3599d0c291a",
 "assets/voix/m3_secu_casque_moto.mp3": "027a6923d413",
 "assets/voix/m3_secu_ceinture.mp3": "1118767cadda",
 "assets/voix/m3_secu_gants_moto.mp3": "91688166b0cb",
 "assets/voix/m3_voit_bonne_journee.mp3": "bffb4df50a1e",
 "assets/voix/m3_voit_courses.mp3": "ba7c04b60270",
 "assets/voix/m3_voit_fin.mp3": "b809f3a7d3d3",
 "assets/voix/m3_voit_plein.mp3": "944735ea651d",
 "assets/voix/m3_voit_pompe.mp3": "74799b7930f1",
 "assets/voix/m3_voit_porte.mp3": "12d1b4cbd087",
 "assets/voix/m3_voit_roue.mp3": "34183cd1fb78",
 "assets/voix/m3_voit_roue_ok.mp3": "387d2b0da5cf",
 "css/style.css": "1fc7ea028e73",
 "essai3d/chamboule.js": "9783cc6af442",
 "essai3d/fond2d.js": "95678e70a809",
 "essai3d/moteur.js": "4ee96bc3a2e2",
 "essai3d/scene.js": "77b73f7c69aa",
 "essai3d/style3d.css": "9634852b8567",
 "essai3d/vehicules.js": "7f17bc764166",
 "essai3d/lib/LICENSE": "e64e644435ab",
 "essai3d/lib/three.module.min.js": "512c8b83df15",
 "essai3d/lib/addons/loaders/GLTFLoader.js": "72125f26c5de",
 "essai3d/lib/addons/loaders/RGBELoader.js": "ba926de15cff",
 "essai3d/lib/addons/utils/BufferGeometryUtils.js": "1fbbb6214482",
 "essai3d/modeles/casque-chantier.glb": "a67b7f13efe7",
 "essai3d/modeles/clou.glb": "657c6ae5f0aa",
 "essai3d/modeles/gant-travail.glb": "c821cd74544c",
 "essai3d/modeles/lunettes-securite.glb": "0519b7cc9669",
 "essai3d/modeles/marteau.glb": "32e29229e69b",
 "essai3d/modeles/perceuse.glb": "671d64d3d431",
 "essai3d/modeles/tournevis-cruciforme.glb": "08e65c68a7b3",
 "essai3d/modeles/tournevis-torx.glb": "e8eab4f023c8",
 "essai3d/modeles/vis-cruciforme.glb": "691c1bccb64b",
 "essai3d/modeles/vis-torx.glb": "72bbf41178b0",
 "essai3d/modeles/personnages/heros.glb": "0972489571a2",
 "essai3d/modeles/vehicules/v-bus.glb": "c59d630d75db",
 "essai3d/modeles/vehicules/v-camion.glb": "0b18de0a0a08",
 "essai3d/modeles/vehicules/v-f1.glb": "7bb2ab8cb1dc",
 "essai3d/modeles/vehicules/v-moto.glb": "07c3b3e9cf4f",
 "essai3d/modeles/vehicules/v-pelleteuse.glb": "61712bfaf8bd",
 "essai3d/modeles/vehicules/v-pickup.glb": "94934d7110c6",
 "essai3d/modeles/vehicules/v-voiture.glb": "accfb9d456ba",
 "essai3d/polices/DancingScript.ttf": "a54f708272bd",
 "essai3d/polices/Fredoka-Bold.ttf": "cc70a76bf8ce",
 "essai3d/polices/OFL-DancingScript.txt": "ee5aafafdbd5",
 "essai3d/polices/OFL.txt": "45f92c63bae7",
 "essai3d/textures/artist_workshop_1k.hdr": "1e594e1dad10",
 "essai3d/textures/plywood_diff.jpg": "3adb4a4cbe84",
 "essai3d/textures/plywood_nor.jpg": "29505577f30a",
 "essai3d/textures/plywood_rough.jpg": "9baaba54dfab",
 "fonds/accueil.jpg": "62e8ec325207",
 "fonds/atelier-etabli.jpg": "8cf5d2ded9c2",
 "fonds/atelier.jpg": "99a60669ada3",
 "fonds/chamboule.jpg": "bec9595d0afc",
 "fonds/village.jpg": "f215d70dd5ea",
 "icones/icone-192.png": "8f8af155d2bd",
 "icones/icone-512.png": "736941d0e75c",
 "img/automobile.png": "f232b18424e4",
 "img/baseball.png": "0f99a19b7145",
 "img/brick.png": "a4e922e3e2a5",
 "img/bus.png": "eb16344857bc",
 "img/bus_stop.png": "a119b012bb77",
 "img/canned_food.png": "4f6e09247d9b",
 "img/clown_face.png": "30034c787605",
 "img/convenience_store.png": "4abb0f899d53",
 "img/cow.png": "4269d57399a8",
 "img/evergreen_tree.png": "a7ee8f0c2c01",
 "img/fuel_pump.png": "380243c40e15",
 "img/hammer.png": "bb5131cd3db9",
 "img/house.png": "e0ba073052eb",
 "img/icone-hautparleur.png": "306770d90a0f",
 "img/icone-lecture.png": "dfb0b76a43dd",
 "img/icone-maison.png": "6b2e64442a09",
 "img/icone-maison.svg": "a22cea72684a",
 "img/icone-repeter.svg": "6ae6c3920a49",
 "img/icone-son.svg": "913bb23fa986",
 "img/locked.png": "23a0856ec92b",
 "img/mechanic.png": "298401105f0e",
 "img/rock.png": "c5da47e0a520",
 "img/school.png": "188a2b9bf5ae",
 "img/screwdriver.png": "b00c9e01187e",
 "img/sheaf_of_rice.png": "ffe8113d8b0a",
 "img/speaker_high_volume.png": "c55664a0639e",
 "img/teddy_bear.png": "0bf677eec901",
 "js/cibles.js": "42fafbe524cc",
 "js/effets.js": "012aca4996e9",
 "js/etat.js": "f1a34961e559",
 "js/main.js": "8575fdeefe36",
 "js/parent.js": "b001874b4b22",
 "js/sons.js": "ad612c334efa",
 "js/textes.js": "e8f78dc4af21",
 "js/voix.js": "b1d36d588e0c",
 "js/ecrans/accueil.js": "e8b140cbd8c5"
};

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const neuf = await caches.open(VERSION);
    // l'ancienne version (et les empreintes de ses fichiers), pour reprendre ce qui n'a pas changé
    let ancien = null, anciennes = {};
    for (const cle of await caches.keys()) {
      if (cle === VERSION) continue;
      const c = await caches.open(cle);
      const r = await c.match('__empreintes__');
      if (r) { ancien = c; anciennes = await r.json(); break; }
    }
    const liste = Object.keys(FICHIERS);
    for (let i = 0; i < liste.length; i += 6) {          // 6 fichiers à la fois
      await Promise.all(liste.slice(i, i + 6).map(async f => {
        if (await neuf.match(f)) return;                   // déjà là (mise à jour reprise après une coupure)
        if (ancien && anciennes[f] === FICHIERS[f]) {
          const r = await ancien.match(f);
          if (r) return neuf.put(f, r);
        }
        const r = await fetch(f, { cache: 'reload' });
        if (!r.ok) throw new Error('fichier manquant : ' + f);
        return neuf.put(f, r);
      }));
    }
    await neuf.put('__empreintes__', new Response(JSON.stringify(FICHIERS)));
  })());
});

self.addEventListener('activate', e => {
  // (la nouvelle version ne s'active que quand le jeu est fermé : on peut ranger les anciennes)
  e.waitUntil(
    caches.keys()
      .then(cles => Promise.all(cles.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then(rep => rep || fetch(e.request).then(r => {
      // Les voix et musiques ajoutées plus tard sont gardées dès leur première lecture
      if (r.ok && new URL(e.request.url).pathname.includes('/assets/')) {
        const copie = r.clone();
        caches.open(VERSION).then(c => c.put(e.request, copie));
      }
      return r;
    }))
  );
});
