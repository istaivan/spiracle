/**
 * MusicManager.js
 * Manages all music playback for Spiracle: The Tracheal Exodus
 * Features:
 * - Title screen music (titlebgm.mp3)
 * - High score music (hiscorebgm.mp3)
 * - Ten background music tracks (bgm01.mp3 - bgm10.mp3)
 * - Music shuffle with 'M' key
 * - Streaming service URL buttons (Spotify, SoundCloud, Tidal, Amazon, Apple)
 * - Volume control
 * - Crossfade between tracks
 */

export class MusicManager {
  constructor() {
    // Audio context for Web Audio API
    this.audioContext = null;
    this.currentTrack = null;
    this.currentGainNode = null;
    this.nextTrack = null;
    this.nextGainNode = null;
    this.isCrossfading = false;
    this.isEnabled = true;
    this.masterVolume = 0.5;
    this.currentPhase = 'title'; // 'title', 'gameplay', 'highscore'
    this.currentTrackIndex = -1;
    this._duckLevel = 0; // 0 = full, 1 = silent — set via duck()/unduck()

    // ---------------------------------------------------------------
    // MUSIC DATABASE — Spiracle: The Tracheal Exodus v3.10
    // All music by Douglas P. Stoothoff
    // ---------------------------------------------------------------
    this.tracks = {

      // Title screen music
      title: [
        {
          name: 'Stuttering Bob Dropped The Rocket Launcher Pt. II',
          file: 'music/titlebgm.mp3',
          artist: 'Douglas P. Stoothoff',
          album: 'Mъdrъ / Mudru',
          release: '441',
          urls: {
            spotify: 'https://open.spotify.com/track/5HJuysHFhG5sEZXgMV1AIJ',
            soundcloud: 'https://soundcloud.com/doug-stoothoff/stutterin-bob-dropped-the-rocket-launcher-pt-ii',
            tidal: 'http://www.tidal.com/track/453093462',
            amazon: '',
            apple: 'https://geo.music.apple.com/us/album/stutterin-bob-dropped-the-rocket-launcher-pt-ii/1837115483?i=1837115487&app=music&ls=1'
          }
        }
      ],

      // High score entry / leaderboard music
      highscore: [
        {
          name: 'Bobbing and Weaving',
          file: 'music/hiscorebgm.mp3',
          artist: 'Douglas P. Stoothoff',
          album: 'Milostivъ / Milostivŭ',
          release: '521',
          urls: {
            spotify: 'https://open.spotify.com/track/7ltmwraNsWyIrFoAcZLlB1',
            soundcloud: 'https://soundcloud.com/doug-stoothoff/mirror-fall-ost-05-bobbing-and-weaving',
            tidal: 'http://www.tidal.com/track/492594427',
            amazon: '',
            apple: 'https://geo.music.apple.com/us/album/bobbing-and-weaving-track-05/1872521924?i=1872521929&app=music&ls=1'
          }
        }
      ],

      // Gameplay background music — shuffled during play (bgm01–bgm26)
      gameplay: [
        {
          name: 'Rumbling Cave',
          file: 'music/bgm01.mp3',
          artist: 'Douglas P. Stoothoff',
          album: 'ŠeššEšrā',
          release: '376',
          urls: {
            spotify: 'https://open.spotify.com/track/4P6WXyeujwGarUw250Fx20',
            soundcloud: 'https://soundcloud.com/doug-stoothoff/rumbling-cave-submission-for-weekly-note-composing-jam-2-for-itchio-hosted-by-emscottish-electro-final',
            tidal: 'http://www.tidal.com/track/414224718',
            amazon: 'https://www.amazon.com/dp/B0DV91G6ZB?linkCode=osi&th=1&psc=1',
            apple: 'https://geo.music.apple.com/us/album/rumbling-cave-submission-for-weekly-note-composing/1793386534?i=1793386535&app=music&ls=1'
          }
        },
        {
          name: 'Inexorable Death-Snail',
          file: 'music/bgm02.mp3',
          artist: 'Douglas P. Stoothoff',
          album: 'ŠinEšrā',
          release: '342',
          urls: {
            spotify: 'https://open.spotify.com/track/6Wddhus5sKYxg6hz4D504L',
            soundcloud: 'https://soundcloud.com/doug-stoothoff/inexorable-death-snail',
            tidal: 'http://www.tidal.com/track/392877453',
            amazon: 'https://music.amazon.com/albums/B0DJXXKHWW/?trackAsin=B0DJXQWF98&do=play&ref=dm_ff_featurefm',
            apple: 'https://geo.music.apple.com/us/album/inexorable-death-snail-for-spooky-tune-jam-hosted-by/1773739802?i=1773739803&app=music&ls=1'
          }
        },
        {
          name: 'The Death Knight - Intro',
          file: 'music/bgm03.mp3',
          artist: 'Douglas P. Stoothoff',
          album: 'ŠalāšEšrā',
          release: '344',
          urls: {
            spotify: 'https://open.spotify.com/track/0duXHKgnIbGEDqVbC8LbWh',
            soundcloud: 'https://soundcloud.com/doug-stoothoff/the-death-knight-00-intro-impressions-comp-jam-1-hosted-by-kaleoverlord-itchio',
            tidal: 'http://www.tidal.com/track/394832034',
            amazon: 'https://www.amazon.com/dp/B0DKHLZRNK?linkCode=osi&th=1&psc=1',
            apple: 'https://geo.music.apple.com/us/album/the-death-knight-00-intro-submission-for-impressions/1775645389?i=1775645390&app=music&ls=1'
          }
        },
        {
          name: 'Wandering The Aubergine Threads Of Madness',
          file: 'music/bgm04.mp3',
          artist: 'Douglas P. Stoothoff',
          album: 'ŠalāšEšrā',
          release: '347',
          urls: {
            spotify: 'https://open.spotify.com/track/3HlVHybvLzP79uxUpEUjkA',
            soundcloud: 'https://soundcloud.com/doug-stoothoff/the-death-knight-01-wandering-the-aubergine-threads-of-madness-impressions-comp-jam-1-hosted-by-kaleoverlord-itchio',
            tidal: 'http://www.tidal.com/track/394919626',
            amazon: 'https://www.amazon.com/dp/B0DKJZMFCS?linkCode=osi&th=1&psc=1',
            apple: 'https://geo.music.apple.com/us/album/the-death-knight-01-wandering-the-aubergine/1775698184?i=1775698185&app=music&ls=1'
          }
        },
        {
          name: 'Palisandbox',
          file: 'music/bgm05.mp3',
          artist: 'Douglas P. Stoothoff',
          album: 'ŠalāšEšrā',
          release: '345',
          urls: {
            spotify: 'https://open.spotify.com/track/27ALFGbATfDbbyEq7kfzLA',
            soundcloud: 'https://soundcloud.com/doug-stoothoff/palisandbox-submission-for-sandbox-ost-jam-hosted-by-lonerabbit-itchio',
            tidal: 'http://www.tidal.com/track/394506701',
            amazon: 'https://www.amazon.com/dp/B0DKCYLPXF?linkCode=osi&th=1&psc=1',
            apple: 'https://geo.music.apple.com/us/album/palisandbox-submission-for-sandbox-original-soundtrack/1775172897?i=1775172898&app=music&ls=1'
          }
        },
        {
          name: 'Waiting For The Righting Of The Gömböc',
          file: 'music/bgm06.mp3',
          artist: 'Douglas P. Stoothoff',
          album: 'Ḫamišešrā',
          release: '363',
          urls: {
            spotify: 'https://open.spotify.com/track/4uuK2cjVLoPIYqttHC8iYM',
            soundcloud: 'https://soundcloud.com/doug-stoothoff/waiting-for-the-righting-of-the-gomboc-submission-for-friendly-music-jam-3-for-itchio-dec-2024',
            tidal: 'http://www.tidal.com/track/405882791',
            amazon: 'https://www.amazon.com/dp/B0DQHMRTPN?linkCode=osi&th=1&psc=1',
            apple: 'https://geo.music.apple.com/us/album/waiting-for-the-righting-of-the-g%C3%B6mb%C3%B6c/1785744584?i=1785744585&app=music&ls=1'
          }
        },
        {
          name: "The Hero's Fall",
          file: 'music/bgm07.mp3',
          artist: 'Douglas P. Stoothoff',
          album: 'SebēšEšrā',
          release: '384',
          urls: {
            spotify: 'https://open.spotify.com/track/2WedmqQwPlgspkUBveGRaO',
            soundcloud: 'https://soundcloud.com/doug-stoothoff/the-heros-fall-submission-for-weekly-note-composing-jam-5-hosted-by-emscottish-for-itchio-february-2025',
            tidal: 'http://www.tidal.com/track/417936134',
            amazon: 'https://music.amazon.com/albums/B0DX779QPJ/?trackAsin=B0DX6X9V4Z&do=play&ref=dm_ff_amazonmusic.3p',
            apple: 'https://geo.music.apple.com/us/album/the-heros-fall-submission-for-weekly-note-composing/1796952438?i=1796952589&app=music&ls=1'
          }
        },
        {
          name: 'Moments Before Disaster (Acoustic)',
          file: 'music/bgm08.mp3',
          artist: 'Douglas P. Stoothoff',
          album: 'ŠeššEšrā',
          release: '370',
          urls: {
            spotify: 'https://open.spotify.com/track/0x14iIjqQpB4UxIm6c2tbP',
            soundcloud: 'https://soundcloud.com/doug-stoothoff/moments-before-disaster-submission-for-weekly-note-composing-jam-2-for-itchio-january-2025',
            tidal: 'http://www.tidal.com/track/412895046',
            amazon: 'https://www.amazon.com/dp/B0DTKH1K8L?linkCode=osi&th=1&psc=1',
            apple: 'https://geo.music.apple.com/us/album/moments-before-disaster-submission-for-weekly-note/1792137360?i=1792137361&app=music&ls=1'
          }
        },
        {
          name: 'Moments Before Disaster (Electro Final)',
          file: 'music/bgm09.mp3',
          artist: 'Douglas P. Stoothoff',
          album: 'ŠeššEšrā',
          release: '371',
          urls: {
            spotify: 'https://open.spotify.com/track/4n7GpWpVZjd8FNeRLY1EN3',
            soundcloud: 'https://soundcloud.com/doug-stoothoff/moments-before-disaster-submission-for-weekly-note-composing-jam-2-for-itchio-electro-final',
            tidal: 'http://www.tidal.com/track/412918206',
            amazon: 'https://www.amazon.com/dp/B0DTKLQQC1?linkCode=osi&th=1&psc=1',
            apple: 'https://geo.music.apple.com/us/album/moments-before-disaster-submission-for-weekly-note/1792105637?i=1792105638&app=music&ls=1'
          }
        },
        {
          name: 'Dwarvenhome Buddy Castle',
          file: 'music/bgm10.mp3',
          artist: 'Douglas P. Stoothoff',
          album: 'Kantakainen',
          release: '545',
          urls: {
            spotify: 'https://open.spotify.com/track/4rUrtUohLjq7Licl2iuWPA',
            soundcloud: 'https://soundcloud.com/doug-stoothoff/dwarvenhome-buddy-castle',
            tidal: 'http://www.tidal.com/track/508282024',
            amazon: 'https://music.amazon.com/tracks/B0GT2PQT61/?ref=dm_ff_amazonmusic_3p',
            apple: 'https://geo.music.apple.com/us/album/dwarvenhome-buddy-castle/1886458120?i=1886458132&app=music&ls=1'
          }
        },
        {
          name: 'Stratospheric Starkness',
          file: 'music/bgm11.mp3',
          artist: 'Douglas P. Stoothoff',
          album: 'Milostivъ / Milostivŭ',
          release: '522',
          urls: {
            spotify: 'https://open.spotify.com/track/1JQdKr52lmtlDBDWjwnMPt',
            soundcloud: 'https://soundcloud.com/doug-stoothoff/mirror-fall-ost-06-stratospheric-starkness',
            tidal: 'http://www.tidal.com/track/492594992',
            amazon: 'https://music.amazon.com/tracks/B0GK17XN51/?ref=dm_ff_amazonmusic_3p',
            apple: 'https://geo.music.apple.com/us/album/mirror-fall-official-original-soundtrack-06-stratospheric/1871886173?i=1871886174&app=music&ls=1'
          }
        },
        {
          name: "Oh That's Really Not Good",
          file: 'music/bgm12.mp3',
          artist: 'Douglas P. Stoothoff',
          album: 'Strastьnъ / Strastĭnŭ',
          release: '512',
          urls: {
            spotify: 'https://open.spotify.com/track/4DJ9ambpTPFYCm58hUtnZA',
            soundcloud: 'https://soundcloud.com/doug-stoothoff/oh-thats-really-not-good',
            tidal: 'http://www.tidal.com/track/488336122',
            amazon: 'https://www.amazon.com/dp/B0GFTSL8HR?linkCode=osi&th=1&psc=1',
            apple: 'https://geo.music.apple.com/us/album/oh-thats-really-not-good/1867696765?i=1867696768&app=music&ls=1'
          }
        },
        {
          name: 'Dark Forest Walk',
          file: 'music/bgm13.mp3',
          artist: 'Douglas P. Stoothoff',
          album: 'QuinDeka',
          release: '241',
          urls: {
            spotify: 'https://open.spotify.com/track/17N89677hpLxqm8fUk9RWf',
            soundcloud: 'https://soundcloud.com/doug-stoothoff/dark-forest-walk',
            tidal: 'http://www.tidal.com/track/345184633',
            amazon: 'https://music.amazon.com/albums/B0CVDXHW71/?trackAsin=B0CVDX2YPP&do=play&ref=dm_ff_featurefm',
            apple: 'https://geo.music.apple.com/us/album/dark-forest-walk/1730862445?i=1730862446&app=music&ls=1'
          }
        },
        {
          name: 'Radiant Reverie',
          file: 'music/bgm14.mp3',
          artist: 'Douglas P. Stoothoff',
          album: 'QuinDeka',
          release: '251',
          urls: {
            spotify: 'https://open.spotify.com/track/0sQWWAvPs89M6xjXXjOpLT',
            soundcloud: 'https://soundcloud.com/doug-stoothoff/radiant-reverie',
            tidal: 'http://www.tidal.com/track/349120398',
            amazon: 'https://music.amazon.com/albums/B0CWJVP8D1/?trackAsin=B0CWJZ44Z5&do=play&ref=dm_ff_featurefm',
            apple: 'https://geo.music.apple.com/us/album/radiant-reverie/1733144894?i=1733144896&app=music&ls=1'
          }
        },
        {
          name: 'Xuberance 5',
          file: 'music/bgm15.mp3',
          artist: 'Douglas P. Stoothoff',
          album: 'QuattuorDeka',
          release: '229',
          urls: {
            spotify: 'https://open.spotify.com/track/0VRawFd7Dfk50btwGnT2my',
            soundcloud: 'https://soundcloud.com/doug-stoothoff/xuberance-5',
            tidal: 'http://www.tidal.com/track/341328984',
            amazon: 'https://music.amazon.com/albums/B0CT8VF57G/?trackAsin=B0CT8Y8MH7&do=play&ref=dm_ff_featurefm',
            apple: 'https://geo.music.apple.com/us/album/xuberance-5/1727471518?i=1727471519&app=music&ls=1'
          }
        },
        {
          name: '皆さん、なぜそんなにキュンキュンするのですか? / Why So Squeamish, Gentlemen',
          file: 'music/bgm16.mp3',
          artist: 'Douglas P. Stoothoff',
          album: 'QuattuorDeka',
          release: '225',
          urls: {
            spotify: 'https://open.spotify.com/track/0kHzbfRMiu5wA30395WYlM',
            soundcloud: 'https://soundcloud.com/doug-stoothoff/why-so-squeamish-ladies-and-gentlemen',
            tidal: 'http://www.tidal.com/track/340274423',
            amazon: 'https://music.amazon.com/albums/B0CSF8MQYV/?trackAsin=B0CSF8MQYT&do=play&ref=dm_ff_featurefm',
            apple: 'https://geo.music.apple.com/us/album/%E7%9A%86%E3%81%95%E3%82%93-%E3%81%AA%E3%81%9C%E3%81%9D%E3%82%93%E3%81%AA%E3%81%AB%E3%82%AD%E3%83%A5%E3%83%B3%E3%82%AD%E3%83%A5%E3%83%B3%E3%81%99%E3%82%8B%E3%81%AE%E3%81%A7%E3%81%99%E3%81%8B-why-so-squeamish-gentlemen-minasan/1726272967?i=1726272968&app=music&ls=1'
          }
        },
        {
          name: "See, But I'm Harmless! (Very Slight Alpha)",
          file: 'music/bgm17.mp3',
          artist: 'Douglas P. Stoothoff',
          album: 'Strastьnъ / Strastĭnŭ',
          release: '228A',
          urls: {
            spotify: 'https://open.spotify.com/track/5YlDf4tBVmbRMN9WovxwF0',
            soundcloud: 'https://soundcloud.com/doug-stoothoff/see-but-im-harmless-very-slight-alpha',
            tidal: 'http://www.tidal.com/track/483871211',
            amazon: 'https://www.amazon.com/dp/B0GBH43XBJ?linkCode=osi&th=1&psc=1',
            apple: 'https://geo.music.apple.com/us/album/see-but-im-harmless-very-slight-alpha/1863241536?i=1863241537&app=music&ls=1'
          }
        },
        {
          name: 'The Adventures Of Runch Bleak',
          file: 'music/bgm18.mp3',
          artist: 'Douglas P. Stoothoff',
          album: 'QuattuorDeka',
          release: '235',
          urls: {
            spotify: 'https://open.spotify.com/track/6RTp1v5yZHOlS3z19rAYhL',
            soundcloud: 'https://soundcloud.com/doug-stoothoff/the-adventures-of-runch-bleak',
            tidal: 'http://www.tidal.com/track/343678305',
            amazon: 'https://music.amazon.com/albums/B0CV9H3KY5/?trackAsin=B0CV9QGRL7&do=play&ref=dm_ff_featurefm',
            apple: 'https://geo.music.apple.com/us/album/the-adventures-of-runch-bleak/1729582561?i=1729582562&app=music&ls=1'
          }
        },
        {
          name: 'Action: Meander!',
          file: 'music/bgm19.mp3',
          artist: 'Douglas P. Stoothoff',
          album: 'QuattuorDeka',
          release: '236',
          urls: {
            spotify: 'https://open.spotify.com/track/0nUzaIFn8w94IwH4jJJWEI',
            soundcloud: 'https://soundcloud.com/doug-stoothoff/action-meander',
            tidal: 'http://www.tidal.com/track/344945036',
            amazon: 'https://music.amazon.com/albums/B0CTLYNCWH/?trackAsin=B0CTMF1WJC&do=play&ref=dm_ff_featurefm',
            apple: 'https://geo.music.apple.com/us/album/action-meander/1729668029?i=1729668030&app=music&ls=1'
          }
        },
        {
          name: 'Zero-Sum Games',
          file: 'music/bgm20.mp3',
          artist: 'Douglas P. Stoothoff',
          album: 'QuattuorDeka',
          release: '231',
          urls: {
            spotify: 'https://open.spotify.com/track/6cO54EhWkgHI8mJkrbU9jS',
            soundcloud: 'https://soundcloud.com/doug-stoothoff/zero-sum-games',
            tidal: 'http://www.tidal.com/track/344945031',
            amazon: 'https://music.amazon.com/albums/B0CTGRJH4Q/?trackAsin=B0CTGPMPP4&do=play&ref=dm_ff_featurefm',
            apple: 'https://geo.music.apple.com/us/album/zero-sum-games/1728522864?i=1728522865&app=music&ls=1'
          }
        },
        {
          name: 'Hell Is Locked From The Inside',
          file: 'music/bgm21.mp3',
          artist: 'Douglas P. Stoothoff',
          album: 'TreDeka',
          release: '211',
          urls: {
            spotify: 'https://open.spotify.com/track/6GC0ssTovsHVtzdotoBD2S',
            soundcloud: 'https://soundcloud.com/doug-stoothoff/hell-is-locked-from-the-inside',
            tidal: 'http://www.tidal.com/track/337026469',
            amazon: 'https://music.amazon.com/albums/B0CQXFB3GX/?trackAsin=B0CQXFWNJ5&do=play&ref=dm_ff_featurefm',
            apple: 'https://geo.music.apple.com/us/album/hell-is-locked-from-the-inside/1722991005?i=1722991006&app=music&ls=1'
          }
        },
        {
          name: 'We Have Titrated Our Relational Connection',
          file: 'music/bgm22.mp3',
          artist: 'Douglas P. Stoothoff',
          album: 'TreDeka',
          release: '210',
          urls: {
            spotify: 'https://open.spotify.com/track/4gWvLfdGRkVhnT8pxpE1eC',
            soundcloud: 'https://soundcloud.com/doug-stoothoff/we-have-titrated-our-relational-connection',
            tidal: 'http://www.tidal.com/track/336942397',
            amazon: 'https://music.amazon.com/albums/B0CQVW6W4W/?trackAsin=B0CQW6ZD1S&do=play&ref=dm_ff_featurefm',
            apple: 'https://geo.music.apple.com/us/album/we-have-titrated-our-relational-connection/1722964675?i=1722964676&app=music&ls=1'
          }
        },
        {
          name: 'Toxoplasma of Rage',
          file: 'music/bgm23.mp3',
          artist: 'Douglas P. Stoothoff',
          album: 'TreDeka',
          release: '212',
          urls: {
            spotify: 'https://open.spotify.com/track/1HnMmpsF2hiDOVUEwM5tSt',
            soundcloud: 'https://soundcloud.com/doug-stoothoff/toxoplasma-of-rage',
            tidal: 'http://www.tidal.com/track/339396111',
            amazon: 'https://music.amazon.com/albums/B0CS1PDMSM/?trackAsin=B0CS1XQ4T1&do=play&ref=dm_ff_featurefm',
            apple: 'https://geo.music.apple.com/us/album/toxoplasma-of-rage/1723438410?i=1723438415&app=music&ls=1'
          }
        },
        {
          name: 'Contains : Squirrel',
          file: 'music/bgm24.mp3',
          artist: 'Douglas P. Stoothoff',
          album: 'TreDeka',
          release: '213',
          urls: {
            spotify: 'https://open.spotify.com/track/55sEkbVUJN0QraHnFCgbjP',
            soundcloud: 'https://soundcloud.com/doug-stoothoff/contains-squirrel',
            tidal: 'http://www.tidal.com/track/337528341',
            amazon: 'https://music.amazon.com/albums/B0CS1PDMSM/?trackAsin=B0CS1T7T1P&do=play&ref=dm_ff_featurefm',
            apple: 'https://geo.music.apple.com/us/album/contains-squirrel/1723586717?i=1723586718&app=music&ls=1'
          }
        },
        {
          name: 'Wrangling Psychofauna In The Cognitive Wild West',
          file: 'music/bgm25.mp3',
          artist: 'Douglas P. Stoothoff',
          album: 'TreDeka',
          release: '218',
          urls: {
            spotify: 'https://open.spotify.com/track/6rbczp7yoSwahcfqENVDuW',
            soundcloud: 'https://soundcloud.com/doug-stoothoff/wrangling-psychofauna-in-the-cognitive-wild-west',
            tidal: 'http://www.tidal.com/track/339396117',
            amazon: 'https://music.amazon.com/albums/B0CS1PDMSM/?trackAsin=B0CS28ZDWD&do=play&ref=dm_ff_featurefm',
            apple: 'https://geo.music.apple.com/us/album/wrangling-psychofauna-in-the-cognitive-wild-west/1724638425?i=1724638727&app=music&ls=1'
          }
        },
        {
          name: 'Nowhere Without Complicity',
          file: 'music/bgm26.mp3',
          artist: 'Douglas P. Stoothoff',
          album: 'DoDeka',
          release: '196',
          urls: {
            spotify: 'https://open.spotify.com/track/6aE4XCzuiztI8FizsMG667',
            soundcloud: 'https://soundcloud.com/doug-stoothoff/nowhere-without-complicity',
            tidal: 'http://www.tidal.com/track/333472931',
            amazon: 'https://www.amazon.com/dp/B0CPLJVF6R?linkCode=osi&th=1&psc=1',
            apple: 'https://geo.music.apple.com/us/album/nowhere-without-complicity/1720043365?i=1720043367&app=music&ls=1'
          }
        }
      ]
    };

    this.initializeAudioContext();
    this.createMusicUI();
    this.setupKeyboardControls();
  }

  initializeAudioContext() {
    try {
      this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
      console.log('[MusicManager] AudioContext initialized successfully');
    } catch (error) {
      console.error('[MusicManager] Failed to initialize AudioContext:', error);
      this.isEnabled = false;
    }
  }

  createMusicUI() {
    // Google Fonts for pixel aesthetic matching Spiracle's style
    const fontLink = document.createElement('link');
    fontLink.href = 'https://fonts.googleapis.com/css2?family=Press+Start+2P&family=Noto+Music&display=swap';
    fontLink.rel = 'stylesheet';
    document.head.appendChild(fontLink);

    // ---- CSS animations ----
    const style = document.createElement('style');
    style.textContent = `
      @keyframes spiracleBob1 {
        0%, 100% { transform: translateY(0px); }
        50% { transform: translateY(-4px); }
      }
      @keyframes spiracleBob2 {
        0%, 100% { transform: translateY(-2px); }
        50% { transform: translateY(-6px); }
      }
      @keyframes spiracleGlow {
        0%, 100% { text-shadow: 0 0 6px #00ffaa; }
        50% { text-shadow: 0 0 14px #00ffaa, 0 0 28px #00ffaa; }
      }
      @keyframes musicFadeInOut {
        0%   { opacity: 0; transform: translateX(-50%) translateY(20px); }
        10%  { opacity: 1; transform: translateX(-50%) translateY(0); }
        90%  { opacity: 1; transform: translateX(-50%) translateY(0); }
        100% { opacity: 0; transform: translateX(-50%) translateY(-20px); }
      }
      #spiracle-music-panel * { box-sizing: border-box; }
      .smp-streaming-btn {
        padding: 6px 10px;
        border: 2px solid rgba(255,255,255,0.35);
        border-radius: 4px;
        color: #fff;
        font-family: 'Press Start 2P', cursive;
        font-size: 7px;
        cursor: default;
        transition: opacity 0.2s;
        opacity: 0.8;
        min-width: 70px;
        text-align: center;
        pointer-events: none;
      }
      .smp-streaming-btn.disabled {
        opacity: 0.3 !important;
        cursor: not-allowed;
      }
    `;
    document.head.appendChild(style);

    // ---- Panel container ----
    const panel = document.createElement('div');
    panel.id = 'spiracle-music-panel';
    panel.style.cssText = `
      position: fixed;
      bottom: 0;
      left: 0;
      width: 100%;
      background: linear-gradient(180deg, rgba(0,10,5,0.88) 0%, rgba(0,5,2,0.97) 100%);
      padding: 8px 0 6px;
      z-index: 10001;
      border-top: 3px solid #00ffaa;
      box-shadow: 0 -5px 25px rgba(0,255,170,0.3);
      pointer-events: auto;
      font-family: 'Press Start 2P', cursive;
    `;

    // ---- Row 1: Now Playing with bobbing notes ----
    const row1 = document.createElement('div');
    row1.style.cssText = `
      text-align: center;
      font-size: 10px;
      color: #00ffaa;
      margin-bottom: 4px;
      line-height: 14px;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
    `;
    row1.innerHTML = `
      <span style="font-family:'Noto Music',sans-serif;font-size:16px;color:#00ffaa;
                   animation:spiracleBob1 1.5s ease-in-out infinite;
                   display:inline-block;">♪</span>
      <span style="color:#888;font-size:9px;">NOW PLAYING:</span>
      <span id="smp-track-name" style="color:#00ffaa;animation:spiracleGlow 3s ease-in-out infinite;">
        NO TRACK LOADED
      </span>
      <span style="font-family:'Noto Music',sans-serif;font-size:16px;color:#00ffaa;
                   animation:spiracleBob2 1.5s ease-in-out infinite;
                   display:inline-block;">♪</span>
    `;

    // ---- Row 2: Artist ----
    const row2 = document.createElement('div');
    row2.style.cssText = `
      text-align: center;
      font-size: 8px;
      color: #666;
      margin-bottom: 3px;
      line-height: 12px;
    `;
    row2.innerHTML = `<span id="smp-artist">---</span>`;

    // ---- Row 3: Release # and Album ----
    const row3 = document.createElement('div');
    row3.style.cssText = `
      text-align: center;
      font-size: 8px;
      color: #aaa;
      margin-bottom: 6px;
      line-height: 12px;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 14px;
    `;
    row3.innerHTML = `
      <span>
        <span style="color:#666;">RELEASE #:</span>
        <span id="smp-release" style="color:#00ffcc;margin-left:5px;">---</span>
      </span>
      <span style="color:#444;">|</span>
      <span>
        <span style="color:#666;">ALBUM:</span>
        <span id="smp-album" style="color:#aaffcc;margin-left:5px;">---</span>
      </span>
      <span style="color:#444;">|</span>
      <span id="smp-shuffle-btn" style="
        color:#00ffaa;
        font-size:7px;
        cursor:pointer;
        border:1px solid #00ffaa;
        padding:2px 7px;
        border-radius:3px;
        background:rgba(0,255,170,0.08);
        transition:background 0.15s;
        pointer-events:auto;
        user-select:none;
      ">&#9654;&#9654; SHUFFLE</span>
    `;

    // Wire shuffle button — only active during gameplay phase
    const shuffleBtn = row3.querySelector('#smp-shuffle-btn');
    if (shuffleBtn) {
      shuffleBtn.addEventListener('click', () => {
        if (this.currentPhase === 'gameplay') this.shuffleMusic();
      });
      shuffleBtn.addEventListener('mouseenter', () => {
        shuffleBtn.style.background = 'rgba(0,255,170,0.22)';
      });
      shuffleBtn.addEventListener('mouseleave', () => {
        shuffleBtn.style.background = 'rgba(0,255,170,0.08)';
      });
    }

    // ---- Row 4: Streaming buttons (mouse-click only, no F-keys) ----
    const row4 = document.createElement('div');
    row4.id = 'smp-streaming-row';
    row4.style.cssText = `
      display: flex;
      gap: 8px;
      justify-content: center;
      align-items: center;
    `;

    const services = [
      { name: 'Spotify',    color: '#1DB954', shortName: 'SPOT'   },
      { name: 'Tidal',      color: '#333333', shortName: 'TIDL'   },
      { name: 'SoundCloud', color: '#FF5500', shortName: 'SNDCLD' },
      { name: 'Apple',      color: '#FC3C44', shortName: 'APPL'   },
      { name: 'Amazon',     color: '#FF9900', shortName: 'AMZN'   }
    ];

    this._serviceBtns = {};
    services.forEach(svc => {
      const btn = document.createElement('button');
      btn.id = `smp-btn-${svc.name.toLowerCase()}`;
      btn.className = 'smp-streaming-btn disabled';
      btn.textContent = svc.shortName;
      btn.style.background = svc.color;
      btn.style.pointerEvents = 'auto';
      btn.style.cursor = 'not-allowed';
      btn.addEventListener('click', () => {
        if (!btn.disabled) this._openStreamingService(svc.name.toLowerCase());
      });
      this._serviceBtns[svc.name.toLowerCase()] = btn;
      row4.appendChild(btn);
    });

    // No F-key handler — streaming is mouse-click only
    this._streamingKeyHandler = null;

    // ---- Assemble ----
    panel.appendChild(row1);
    panel.appendChild(row2);
    panel.appendChild(row3);
    panel.appendChild(row4);
    document.body.appendChild(panel);

    this._panel = panel;
  }

  setupKeyboardControls() {
    // M key no longer shuffles music — M is reserved for the tactical map.
    // Use the SHUFFLE button in the music panel instead.
  }

  // ----------------------------------------------------------------
  // Core playback
  // ----------------------------------------------------------------

  async loadTrack(trackInfo) {
    if (!this.audioContext || !this.isEnabled) {
      console.warn('[MusicManager] Audio system not available');
      return null;
    }
    try {
      console.log(`[MusicManager] Loading: ${trackInfo.file}`);
      const response = await fetch(trackInfo.file);
      if (!response.ok) {
        console.warn(`[MusicManager] Track not found: ${trackInfo.file} (${response.status})`);
        return null;
      }
      const arrayBuffer = await response.arrayBuffer();
      const audioBuffer = await this.audioContext.decodeAudioData(arrayBuffer);
      console.log(`[MusicManager] Loaded: ${trackInfo.file} (${audioBuffer.duration.toFixed(2)}s)`);
      return audioBuffer;
    } catch (error) {
      console.error(`[MusicManager] Failed to load ${trackInfo.file}:`, error);
      return null;
    }
  }

  async playTrack(trackInfo, fadeIn = false) {
    if (!this.audioContext || !this.isEnabled) return;

    // Resume audio context if suspended (browser autoplay policy)
    if (this.audioContext.state === 'suspended') {
      await this.audioContext.resume();
    }

    const audioBuffer = await this.loadTrack(trackInfo);
    if (!audioBuffer) return;

    if (this.isCrossfading) {
      console.log('[MusicManager] Already crossfading, skipping playTrack');
      return;
    }

    const source   = this.audioContext.createBufferSource();
    const gainNode = this.audioContext.createGain();

    source.buffer = audioBuffer;
    // loop flag: title and highscore tracks loop continuously
    source.loop = (this.currentPhase === 'title' || this.currentPhase === 'highscore');

    source.connect(gainNode);
    gainNode.connect(this.audioContext.destination);

    // onended fires only when loop=false (gameplay tracks), advances to next
    source.onended = () => {
      if (this.currentTrack === source && !this.isCrossfading) {
        console.log('[MusicManager] Track ended naturally, advancing...');
        this.playNext();
      }
    };

    gainNode.gain.value = fadeIn ? 0 : this._targetVolume();

    if (this.currentTrack && this.currentGainNode) {
      this._crossfade(source, gainNode);
    } else {
      source.start(0);
      this.currentTrack   = source;
      this.currentGainNode = gainNode;
      if (fadeIn) {
        gainNode.gain.linearRampToValueAtTime(
          this._targetVolume(),
          this.audioContext.currentTime + 2
        );
      }
    }

    this._updateNowPlaying(trackInfo);
  }

  // Returns the effective volume accounting for duck state
  _targetVolume() {
    return this.masterVolume * (1 - this._duckLevel);
  }

  _crossfade(newSource, newGainNode) {
    this.isCrossfading = true;
    const fadeTime = 2;
    const now = this.audioContext.currentTime;

    const oldTrack = this.currentTrack;
    const oldGain  = this.currentGainNode;

    if (oldGain) {
      oldGain.gain.linearRampToValueAtTime(0, now + fadeTime);
    }

    newGainNode.gain.value = 0;
    newGainNode.gain.linearRampToValueAtTime(this._targetVolume(), now + fadeTime);

    this.currentTrack    = newSource;
    this.currentGainNode = newGainNode;
    newSource.start(0);

    setTimeout(() => {
      if (oldTrack) {
        try { oldTrack.stop(); } catch (e) { /* already ended */ }
      }
      this.isCrossfading = false;
      console.log('[MusicManager] Crossfade complete');
    }, fadeTime * 1000 + 100);
  }

  // ----------------------------------------------------------------
  // DUCKING — call these from RadioManager / AudioManager
  // ----------------------------------------------------------------

  /**
   * Duck the music under radio/voice/SFX activity.
   * duckLevel: 0 = full volume, 1 = silent.  0.75 works well for radio.
   * rampTime:  seconds to reach the duck level.
   */
  duck(duckLevel = 0.75, rampTime = 0.15) {
    if (!this.audioContext || !this.currentGainNode) return;
    this._duckLevel = Math.max(0, Math.min(1, duckLevel));
    const now = this.audioContext.currentTime;
    this.currentGainNode.gain.cancelScheduledValues(now);
    this.currentGainNode.gain.linearRampToValueAtTime(
      this._targetVolume(), now + rampTime
    );
    console.log(`[MusicManager] Ducked to ${Math.round((1 - this._duckLevel) * 100)}%`);
  }

  /**
   * Restore music to full volume after ducking.
   * rampTime: seconds to ramp back up (slightly slower than duck for natural feel).
   */
  unduck(rampTime = 1.2) {
    if (!this.audioContext || !this.currentGainNode) return;
    this._duckLevel = 0;
    const now = this.audioContext.currentTime;
    this.currentGainNode.gain.cancelScheduledValues(now);
    this.currentGainNode.gain.linearRampToValueAtTime(
      this.masterVolume, now + rampTime
    );
    console.log('[MusicManager] Unducked — restoring full volume');
  }

  // ----------------------------------------------------------------
  // UI updates
  // ----------------------------------------------------------------

  _updateNowPlaying(trackInfo) {
    const nameEl    = document.getElementById('smp-track-name');
    const artistEl  = document.getElementById('smp-artist');
    const releaseEl = document.getElementById('smp-release');
    const albumEl   = document.getElementById('smp-album');

    if (nameEl)    nameEl.textContent   = trackInfo.name   || 'UNTITLED';
    if (artistEl)  artistEl.textContent = trackInfo.artist || '---';
    if (releaseEl) {
      const rel = trackInfo.release || '';
      releaseEl.textContent = rel ? this._toRomanNumeral(rel) : '---';
    }
    if (albumEl)   albumEl.textContent  = trackInfo.album  || '---';

    // Update streaming button states
    const services = ['spotify', 'soundcloud', 'tidal', 'amazon', 'apple'];
    services.forEach(svc => {
      const btn = this._serviceBtns[svc];
      if (!btn) return;
      const hasUrl = trackInfo.urls && trackInfo.urls[svc] && trackInfo.urls[svc].trim() !== '';
      if (hasUrl) {
        btn.classList.remove('disabled');
        btn.style.opacity      = '0.9';
        btn.style.cursor       = 'pointer';
        btn.style.pointerEvents = 'auto';
        btn.disabled = false;
      } else {
        btn.classList.add('disabled');
        btn.style.opacity      = '0.3';
        btn.style.cursor       = 'not-allowed';
        btn.style.pointerEvents = 'none';
        btn.disabled = true;
      }
    });
  }

  _toRomanNumeral(str) {
    const alphaSuffix = str.match(/[A-Za-z]+$/);
    const numPart     = str.replace(/[A-Za-z]+$/, '');
    if (!numPart) return str;
    const num = parseInt(numPart);
    if (isNaN(num)) return str;

    const romanMap = [
      [1000,'M'],[900,'CM'],[500,'D'],[400,'CD'],
      [100,'C'],[90,'XC'],[50,'L'],[40,'XL'],
      [10,'X'],[9,'IX'],[5,'V'],[4,'IV'],[1,'I']
    ];
    let result = '', remaining = num;
    for (const [value, numeral] of romanMap) {
      while (remaining >= value) { result += numeral; remaining -= value; }
    }
    return alphaSuffix ? result + alphaSuffix[0] : result;
  }

  _openStreamingService(service) {
    const tracks = this.tracks[this.currentPhase];
    if (!tracks || this.currentTrackIndex < 0) return;
    const idx   = Math.min(this.currentTrackIndex, tracks.length - 1);
    const track = tracks[idx];
    const url   = track?.urls?.[service];

    if (url && url.trim() !== '') {
      const desk = window.spiDesktop;
      if (desk && desk.openListen) desk.openListen(url, service);
      else window.open(url, '_blank');
    } else {
      this._showUrlNotAvailable();
    }
  }

  _showUrlNotAvailable() {
    const notification = document.createElement('div');
    notification.style.cssText = `
      position: fixed;
      bottom: 80px;
      left: 50%;
      transform: translateX(-50%);
      background: rgba(0, 30, 15, 0.97);
      color: #00ffaa;
      padding: 12px 25px;
      border-radius: 6px;
      border: 2px solid #00ffaa;
      font-family: 'Press Start 2P', cursive;
      font-size: 8px;
      z-index: 10002;
      box-shadow: 0 0 20px rgba(0,255,170,0.5);
      animation: musicFadeInOut 3s ease-in-out forwards;
      max-width: 80%;
      text-align: center;
      line-height: 14px;
    `;
    notification.textContent = 'STREAMING URL NOT YET CONFIGURED';
    document.body.appendChild(notification);
    setTimeout(() => {
      if (notification.parentNode) notification.parentNode.removeChild(notification);
    }, 3100);
  }

  // ----------------------------------------------------------------
  // Phase management (public API)
  // ----------------------------------------------------------------

  /**
   * Switch to title music (titlebgm, looping).
   * Safe to call repeatedly — will no-op if title is already playing.
   */
  playTitleMusic() {
    if (this.currentPhase === 'title' && this.currentTrack) {
      console.log('[MusicManager] Already on title music, no-op');
      return;
    }
    console.log('[MusicManager] -> Title music');
    this.currentPhase      = 'title';
    this.currentTrackIndex = 0;
    this.unduck(0.3); // ensure clean volume before fade in
    this.playTrack(this.tracks.title[0], true);
  }

  /**
   * Switch to high score music (hiscorebgm, looping).
   * Continues looping through the highscore scrolling screen.
   * Only switches away when playTitleMusic() or playGameplayMusic() is called.
   */
  playHighScoreMusic() {
    if (this.currentPhase === 'highscore' && this.currentTrack) {
      console.log('[MusicManager] Already on highscore music, no-op');
      return;
    }
    console.log('[MusicManager] -> High score music');
    this.currentPhase      = 'highscore';
    this.currentTrackIndex = 0;
    this.unduck(0.3);
    this.playTrack(this.tracks.highscore[0], true);
  }

  /**
   * Switch to gameplay music (random bgm, non-looping, auto-advances).
   * Called when a game session starts.
   */
  playGameplayMusic() {
    console.log('[MusicManager] -> Gameplay music');
    const tracks = this.tracks.gameplay;
    if (!tracks || tracks.length === 0) return;
    this.currentPhase      = 'gameplay';
    this.currentTrackIndex = Math.floor(Math.random() * tracks.length);
    this.unduck(0.3);
    this.playTrack(tracks[this.currentTrackIndex], true);
  }

  // ----------------------------------------------------------------
  // Track navigation (gameplay only)
  // ----------------------------------------------------------------

  shuffleMusic() {
    if (this.currentPhase !== 'gameplay') return;
    const tracks = this.tracks.gameplay;
    if (!tracks || tracks.length === 0 || this.isCrossfading) return;

    let newIndex;
    do {
      newIndex = Math.floor(Math.random() * tracks.length);
    } while (newIndex === this.currentTrackIndex && tracks.length > 1);

    this.currentTrackIndex = newIndex;
    console.log(`[MusicManager] Shuffle -> track ${newIndex} (${tracks[newIndex].file})`);
    this.playTrack(tracks[newIndex], true);
    try { if (window.spiSteam) window.spiSteam.consider({ shuffle: true }); } catch (e) {}
  }

  playNext() {
    if (this.currentPhase !== 'gameplay') return; // looping phases don't advance
    const tracks = this.tracks.gameplay;
    if (!tracks || tracks.length === 0 || this.isCrossfading) return;

    this.currentTrackIndex = (this.currentTrackIndex + 1) % tracks.length;
    console.log(`[MusicManager] Next -> track ${this.currentTrackIndex} (${tracks[this.currentTrackIndex].file})`);
    this.playTrack(tracks[this.currentTrackIndex], true);
  }

  // ----------------------------------------------------------------
  // Volume / transport controls
  // ----------------------------------------------------------------

  setVolume(volume) {
    this.masterVolume = Math.max(0, Math.min(1, volume));
    if (this.currentGainNode && this._duckLevel === 0) {
      this.currentGainNode.gain.value = this.masterVolume;
    }
  }

  stop() {
    if (this.currentTrack) {
      try { this.currentTrack.stop(); } catch (e) { /* ignore */ }
      this.currentTrack = null;
    }
    if (this.currentGainNode) {
      this.currentGainNode.gain.value = 0;
    }
  }

  pause() {
    if (this.audioContext && this.audioContext.state === 'running') {
      this.audioContext.suspend();
    }
  }

  resume() {
    if (this.audioContext && this.audioContext.state === 'suspended') {
      this.audioContext.resume();
    }
  }

  destroy() {
    this.stop();
    if (this._streamingKeyHandler) {
      window.removeEventListener('keydown', this._streamingKeyHandler);
    }
    if (this._panel && this._panel.parentNode) {
      this._panel.parentNode.removeChild(this._panel);
    }
  }
}
