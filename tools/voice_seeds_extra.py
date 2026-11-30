"""Second seed table for the Voice Ledger — the v5.80 diversity pass.

Kept in its own module so the v5.70 core stubs in `gen_voice_ledger.py` stay
legible as *the original seed*, and this reads as the expansion it is.

What this pass adds, and why it matters more than raw line count: the first
bank had two or three factions speaking at most event points, so the radio was
COMMAND and ANALYST with occasional VANGUARD. Here every event gets the full
cast where the cast has something to say — the CARTEL treats every corpse as
inventory, NEUTRAL is the civilian population nobody evacuated, SWARM is not a
faction so much as the lung talking back. A player who hears the same event
twice should get a different *speaker*, not just a different sentence.

SWARM lines stay short and declarative on purpose: it runs at pitch 0.4 /
rate 0.6 through the bitcrusher, and long sentences turn to mud at that
setting. The seed has to know what the pipeline will do to it.
"""

EXTRA_SEEDS = {
    "SORTIE_START": {
        "CARTEL": [
            "Exterminator. When you are done being heroic, I buy chitin at fair weight.",
            "$THEATRE has a gland market. Ask for me by no name at all.",
            "Everything you burn in there was worth something to somebody.",
        ],
        "NEUTRAL": [
            "They told us the cordon would hold at $THEATRE. It did not.",
            "You are the fourth one they have sent. Say hello to the third for us.",
            "There are still people in $BELT. Or there were.",
        ],
        "SIGNALS": [
            "Channel is yours. Swarm traffic on the low band already.",
            "You are transmitting clean. That will not last in $BELT.",
        ],
        "SWARM": ["A new mouth.", "It breathes the old way.", "Small. Warm. Loud."],
    },
    "WAVE_START": {
        "ANALYST": [
            "Mass movement on the rack. They are ventilating to move.",
            "Spike in metabolic output across $THEATRE. That is a wave.",
            "Count is climbing. $LAYOUT will funnel them. Use it.",
        ],
        "SIGNALS": [
            "Pheromone chatter just spiked. They are coordinating.",
            "Whatever you did, the whole belt heard it.",
        ],
        "CARTEL": ["More of them means more chitin. Try to leave some intact."],
    },
    "WAVE_CLEAR": {
        "COMMAND": [
            "Wave broken. The cordon holds.",
            "Field is yours for the moment. Use the moment.",
        ],
        "SIGNALS": ["Chatter has dropped off. They are regrouping, not leaving."],
        "CARTEL": ["Lovely. Now the harvest. Mind the elytra, they crack."],
        "NEUTRAL": ["Is it over? It is never over."],
    },
    "BELT_ENTER": {
        "VANGUARD": [
            "Feels different in here. Thinner.",
            "$BELT. My filters are already complaining.",
            "Squad is in $BELT and nobody likes it.",
        ],
        "CARTEL": [
            "$BELT product fetches double. Nobody sane goes in.",
            "You are in $BELT now. My prices just went up too.",
        ],
        "NEUTRAL": ["Nothing lives in $BELT. Nothing that was here first."],
        "SWARM": ["You are inside now.", "The lung knows you.", "Breathe. It is ours."],
    },
    "BELT_THIN_WARNING": {
        "VANGUARD": [
            "Recycler belt. Everyone check your seals.",
            "This air is not air, boss.",
        ],
        "SIGNALS": ["Signal is thin here too. Everything is."],
        "NEUTRAL": ["We used to send crews into $BELT. We stopped sending crews."],
    },
    "OXYGEN_LOW": {
        "COMMAND": [
            "Watch your consumption, Exterminator. $BELT is not forgiving.",
            "Your oxygen is dropping faster than doctrine allows. Adjust.",
        ],
        "SIGNALS": ["Your suit telemetry is getting ragged. So is your voice."],
        "CARTEL": ["Dead men buy nothing. Breathe."],
        "SWARM": ["Slower now.", "It tires."],
    },
    "OXYGEN_CRITICAL": {
        "VANGUARD": ["Boss, your oxygen! Get out!", "He is not going to make it. Cover him!"],
        "SIGNALS": ["I am losing your carrier. That is the suit, not the channel."],
        "SWARM": ["Soon.", "The lung takes it back.", "Stop. Rest. Stay."],
        "NEUTRAL": ["That is how the last one sounded."],
    },
    "FORMATION_ILLEGAL": {
        "ANALYST": [
            "Doctrine table refuses $FORM for this archetype. It is not a suggestion.",
            "$LAYOUT will not hold $FORM. The geometry says no before the enemy does.",
        ],
        "SIGNALS": ["Squad is querying that order. Doctrine came back negative."],
    },
    "FORMATION_SET": {
        "COMMAND": ["$FORM approved for $LAYOUT. Execute.", "Doctrine confirms $FORM. $VERB."],
        "ANALYST": ["$FORM is legal here. Spacing logged."],
    },
    "SQUAD_CAP_REACHED": {
        "ANALYST": [
            "Saturation. Another body in $LAYOUT costs more than it adds.",
            "Reinforcement ceiling. The archetype caps the drop, not the budget.",
        ],
        "CARTEL": ["No more bodies? Good. Fewer shares."],
    },
    "CORDON_DENIED": {
        "VANGUARD": [
            "They will not clear the burn, boss. Not on this air.",
            "Cordon is a no. We are doing this the long way.",
        ],
        "SIGNALS": ["Stricture came back denied. I relayed it twice, same answer."],
        "SWARM": ["No fire.", "You may not burn what breathes you."],
    },
    "WARP_COMMIT": {
        "VANGUARD": [
            "Transit. Hold on to something.",
            "Moving belts. Everybody check in on the other side.",
        ],
        "ANALYST": ["Warp committed. Recomputing your oxygen law for $THEATRE."],
        "CARTEL": ["That transit cost you real chitin. I hope it is worth it."],
    },
    "INTERCEPT_OPEN": {
        "COMMAND": [
            "Break that signal, Exterminator. Names are worth casualties.",
            "Intelligence opportunity. Hold the channel.",
        ],
        "ANALYST": ["If you break this we stop calling them unknowns."],
        "VANGUARD": ["We will hold. Go do the clever thing."],
    },
    "DECRYPT_GENUS": {
        "COMMAND": ["Partial intelligence. Better than none. Keep working the band."],
        "VANGUARD": ["Half a name. I will take half a name."],
        "SWARM": ["You take a word.", "A word is not a throat."],
    },
    "DECRYPT_BINOMIAL": {
        "COMMAND": [
            "Full nomenclature. Every taxon in $THEATRE is now on the record.",
            "Excellent work. The catalogue is complete for this belt.",
        ],
        "VANGUARD": ["Now we know what is killing us. Progress."],
        "CARTEL": ["Named specimens are worth triple. Do that again."],
        "SWARM": ["You have our names.", "Names did not save the others."],
    },
    "INTERCEPT_FAIL": {
        "COMMAND": ["Signal lost. Try again when the air is thicker."],
        "ANALYST": ["Decrypt aborted. Thin air slows the breach. That is the law, not bad luck."],
        "VANGUARD": ["Gone? All that for nothing."],
    },
    "VENT_TAGGED": {
        "COMMAND": ["Vents are the objective now. Everything else is noise."],
        "SIGNALS": ["Vent positions relayed to the squad. They are moving."],
        "SWARM": ["Do not.", "Those are how it breathes."],
    },
    "VENT_DESTROYED": {
        "COMMAND": ["Vent neutralised. Shield integrity is failing."],
        "SIGNALS": ["Its thermal chatter just went frantic."],
        "SWARM": ["It burns.", "You have hurt the lung."],
    },
    "BOSS_SPAWN": {
        "ANALYST": [
            "Metabolic signature off my scale. That is $BOSS.",
            "$BOSS. Mass reading says it should not be able to stand.",
        ],
        "SIGNALS": ["Everything on the band just went quiet. That is it arriving."],
        "CARTEL": ["A named engine. Do you have any idea what that carapace is worth?"],
        "NEUTRAL": ["We named it before you did. We named it after what it took."],
    },
    "BOSS_DOWN": {
        "SIGNALS": [
            "Signature is gone. $BOSS is off the band.",
            "The whole belt chatter just changed key.",
        ],
        "CARTEL": ["$BOSS down. Do not let the squad touch the carapace. That is mine."],
        "NEUTRAL": ["It is dead. Say it again. It is dead."],
        "SWARM": ["$BOSS sheds.", "One throat closes. The lung has many."],
    },
    "STAGE_CLEAR": {
        "VANGUARD": ["Sector is clear. Nobody is shooting at us. Strange feeling."],
        "SIGNALS": ["Cadastre updated. $THEATRE is marked cordoned."],
        "CARTEL": ["Cleared sector. That is a market I can open."],
        "NEUTRAL": ["Cordoned. That is what they said about $THEATRE too."],
    },
    "EGG_FOUND": {
        "COMMAND": ["Undocumented doctrine. Log it. Do not explain it."],
        "SIGNALS": ["Something just answered on a band that should not be live."],
        "VANGUARD": ["What was that? Did you do that?"],
        "SWARM": ["You found a hollow.", "Older than the cordon."],
    },
    "HARVEST_MILESTONE": {
        "ANALYST": ["Harvest total crossed a requisition threshold. Your rack can take more."],
        "VANGUARD": ["That is a lot of chitin, boss. We are going to need a bigger drop."],
        "NEUTRAL": ["All that shell. It was somebody home."],
    },
    "PICKUP_RARE": {
        "COMMAND": ["Rare gland recovered. Requisition notified."],
        "VANGUARD": ["Nice find. Do not drop it."],
        "SWARM": ["That was grown, not made.", "You wear our organs."],
    },
    "UPGRADE": {
        "VANGUARD": ["New kit? About time.", "Suit is looking meaner."],
        "CARTEL": ["Requisition grade. I could have got you better, cheaper."],
    },
    "PLAYER_HURT": {
        "COMMAND": ["Damage logged. Keep the cordon."],
        "SIGNALS": ["Your telemetry jumped. Talk to me."],
        "SWARM": ["It leaks.", "Warm."],
    },
    "PLAYER_CRITICAL": {
        "ANALYST": ["You are one hit from a casualty report I do not want to write."],
        "SIGNALS": ["Vitals critical. I am holding the channel open for you."],
        "CARTEL": ["Do not die owing me."],
        "SWARM": ["Nearly.", "Lie down in the lung."],
    },
    "ALLY_DOWN": {
        "ANALYST": ["Squad casualty. Recomputing your effective cap."],
        "SIGNALS": ["Lost their carrier. That is confirmed."],
        "CARTEL": ["Their share reverts to the pool. That is the contract."],
        "SWARM": ["One less.", "The lung is fed."],
    },
}


# ---------------------------------------------------------------------------
# The taxon block. These carry $TAXON, which the expander crosses with the
# actual roster — so the radio names the thing on screen rather than "hostiles".
# This is the slot that makes the bank feel authored: 589 taxa exist and the
# first pass never once said one of their names out loud.
# ---------------------------------------------------------------------------
TAXON_SEEDS = {
    "WAVE_START": {
        "ANALYST": [
            "Reading $TAXON in the wave. Adjust your spacing accordingly.",
            "$TAXON confirmed on approach. You have fought worse in $BELT.",
        ],
        "VANGUARD": ["$TAXON on the left! I see $TAXON!", "It is $TAXON again. I hate those."],
        "SIGNALS": ["Pheromone signature matches $TAXON. Whole cluster of them."],
    },
    "DECRYPT_BINOMIAL": {
        "ANALYST": [
            "Nomenclature released. That thing is $TAXON and it always was.",
            "$TAXON. Now it has a name it can go in the ledger.",
        ],
        "SIGNALS": ["Full break. Their traffic calls it $TAXON."],
    },
    "VENT_TAGGED": {
        "ANALYST": ["$TAXON vents its heat laterally. That is the soft part."],
    },
    "PLAYER_HURT": {
        "VANGUARD": ["$TAXON got you! Break off!"],
        "ANALYST": ["Damage profile matches $TAXON. Watch your flank."],
    },
    "ALLY_DOWN": {
        "VANGUARD": ["$TAXON took them. $TAXON took them and I could not get there."],
    },
    "HARVEST_MILESTONE": {
        "CARTEL": ["$TAXON chitin at that weight? I can retire on it."],
    },
    "PICKUP_RARE": {
        "ANALYST": ["That gland came out of a $TAXON. Handle it warm."],
    },
    "BELT_ENTER": {
        "ANALYST": ["$BELT roster is led by $TAXON. Expect them early."],
    },
    "SWARM_TAUNT_UNUSED": {},
}


# ---------------------------------------------------------------------------
# EARLY BAND — tilted to the first 20% of the campaign by stage order
# (stages 1-6 of 32). Douglas: "a 1/3 size-again increase in the variety of
# voice but have that all tilted to first 20% of the game by stage-order".
#
# Why the tilt is the right shape rather than just "more lines": a player forms
# their whole impression of the radio in the opening minutes, and almost every
# richly-voiced event in the bank is a LATE one — boss kills, decrypts, belt
# crossings, cordon denials. The opening was carried by two or three lines that
# repeated. These records are banded EARLY and the runtime prefers them while
# the campaign is still in its first fifth, so the density the player meets
# first is the highest density in the game.
#
# They are also *narratively* early: nobody here knows what they are fighting
# yet. The doubt, the bad briefings and the fresh-unit chatter all belong at the
# front and would read as wrong at stage 30.
# ---------------------------------------------------------------------------
EARLY_SEEDS = {
    "SORTIE_START": {
        "COMMAND": [
            "First cordon, Exterminator. Everything after this one is easier. That is a lie, but hold on to it.",
            "You have the standard loadout and the standard briefing. Both are optimistic.",
            "Welcome to $THEATRE. Doctrine is CONPLAN 8888 and doctrine is all we have.",
            "You are new, so once: cordon means seal it, incinerate means finish it. Nothing in between.",
            "Stage one of thirty-two. Try to make it look deliberate.",
        ],
        "VANGUARD": [
            "First drop with you. Squad is nervous but they will not say so.",
            "We have done this eleven times. We have come back nine.",
            "Fresh unit, fresh cordon. Try to keep up, boss.",
            "Nobody here has fought in $BELT before. Including you.",
        ],
        "ANALYST": [
            "I have never had telemetry this clean. It will not stay this clean.",
            "Baseline readings for $THEATRE. Everything I say later is measured against now.",
            "First sortie, so I will over-explain. Tell me when to stop.",
        ],
        "NEUTRAL": [
            "You are the first one they have sent to $THEATRE who looked ready.",
            "There were forty of us in $BELT. Ask me again next week.",
        ],
        "SIGNALS": [
            "Channel test. You are five by five and the swarm can hear you too.",
            "First contact protocols. Do not answer anything that answers you.",
        ],
    },
    "WAVE_START": {
        "VANGUARD": [
            "First real wave. Watch how they move — they learn.",
            "Here they come. Remember your spacing.",
            "This is the easy one, boss. Enjoy it.",
        ],
        "COMMAND": [
            "Early wave. Small. Use it to learn the ground.",
            "They are testing you. Answer the test.",
        ],
        "ANALYST": [
            "Wave one of many. I am building your baseline from this.",
            "Low count. $LAYOUT is doing you a favour.",
        ],
    },
    "WAVE_CLEAR": {
        "VANGUARD": [
            "Clear. That was not so bad.",
            "Everyone still standing? Good. That will not always be the answer.",
        ],
        "ANALYST": ["Your first clear is logged. Efficiency was survivable."],
        "COMMAND": ["Wave cleared. Do not get comfortable with the number."],
    },
    "PLAYER_HURT": {
        "VANGUARD": [
            "First blood is theirs. Shake it off.",
            "You are hit. Suit is holding. Suit will not always hold.",
        ],
        "ANALYST": ["Damage baseline recorded. Now I know what your armour does."],
    },
    "BELT_ENTER": {
        "ANALYST": [
            "Your first belt transition. Feel the drain change? That is the law, not your imagination.",
            "This is what I meant about oxygen. $BELT charges more per breath than the cordon belt.",
        ],
        "COMMAND": ["First crossing. Every belt has its own lung. Learn them in this order."],
    },
    "PICKUP_RARE": {
        "ANALYST": ["Your first gland. It multiplies harvest, it does not heal you. People confuse those."],
        "CARTEL": ["First gland already? You will be worth knowing."],
    },
    "INTERCEPT_OPEN": {
        "SIGNALS": [
            "First intercept. Tap the channel and hold it — thin air makes it slower, not impossible.",
            "You have not broken one of these before. It is mostly patience.",
        ],
    },
    "BOSS_SPAWN": {
        "VANGUARD": ["That is the first named one. They get worse.",
                     "Nobody in this squad has killed a named engine. Today, maybe."],
        "COMMAND": ["Your first named engine. It has a name because it earned one."],
        "NEUTRAL": ["That is the thing that took the north cordon. All of it."],
    },
    "BOSS_DOWN": {
        "VANGUARD": ["First named kill! Did you see that?",
                     "We actually did it. We actually did it."],
        "COMMAND": ["First stage closed. Thirty-one to go. Do not celebrate long."],
        "ANALYST": ["Molt logged. Now you know what a shed looks like."],
    },
    "OXYGEN_LOW": {
        "ANALYST": ["This is the readout I told you about. $O2 percent and falling.",
                    "Your first low-oxygen event. Note what you were doing when it started."],
        "VANGUARD": ["Boss — the O2. That is the one thing out here that does not miss."],
    },
    "FORMATION_ILLEGAL": {
        "VANGUARD": ["Doctrine says no. It will say no a lot. Learn which ground allows what.",
                     "That is your first refusal. It is the ground, not the squad."],
        "ANALYST": ["Refusal logged. $LAYOUT answers to $VERB. That never changes."],
    },
    "ALLY_DOWN": {
        "VANGUARD": ["We lost one. First one. It does not get easier, it gets quieter."],
        "NEUTRAL": ["First name on your wall. There is a lot of wall."],
    },
    "UPGRADE": {
        "ANALYST": ["Your first requisition. Every piece changes your consumption curve — read them."],
        "VANGUARD": ["New kit already? Somebody upstairs likes you."],
    },
    "STAGE_CLEAR": {
        "COMMAND": ["First sector cordoned. The map redraws around you now.",
                    "Stage closed. The next belt will not resemble this one."],
        "SIGNALS": ["Cadastre has you on the board. People upstairs noticed."],
    },
    "HARVEST_MILESTONE": {
        "CARTEL": ["First real weight of chitin. I am adding you to a list. A good list."],
        "ANALYST": ["Harvest threshold crossed for the first time. The rack scales from here."],
    },
    "VENT_TAGGED": {
        "ANALYST": ["First vents you have tagged. Remember this: scanned vents take four times kinetic."],
        "VANGUARD": ["Those glowing ones? Shoot those. That is the whole trick."],
    },
    "CORDON_DENIED": {
        "COMMAND": ["First refusal from the stricture. It is not broken. You are just short of air."],
        "ANALYST": ["The stricture will do this whenever your O2 is under the belt line. Plan around it."],
    },
}
