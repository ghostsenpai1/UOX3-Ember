/// <reference path="../../definitions.d.ts" />
// @ts-check
const scriptID = 19100;// this is the script id
const PlantDelayTimer = 82800000;//82800000 Every 23 hours plant grows

// Seed breed IDs correspond to the existing plant DFN sections; index 0 means no seed.
// Breeds 1-17 are crossable, while breeds 18-42 are non-crossable in the current implementation.
var PlantSeedDefinitions = [
	null, "CampionFlowerSeed", "PoppiesSeed", "SnowdropSeed", "BulrusheSeed", "LilieSeed",
	"PampasGrassSeed", "RusheSeed", "ElephantEarPlantrSeed", "FernSeed", "PonytailPalmSeed",
	"SmallPalmSeed", "CenturyPlantSeed", "WaterPlantSeed", "SnakePlantSeed", "PricklyPearCactusSeed",
	"BarrelCactusSeed", "TribarrelCactusSeed", "CommonGreenBonsaiSeed", "CommonPinkBonsaiSeed",
	"UncommonGreenBonsaiSeed", "UncommonPinkBonsaiSeed", "RareGreenBonsai", "RarePinkBonsai",
	"ExceptionalBonsai", "ExoticBonsai", "Cactus", "FlaxFlowers", "FoxgloveFlowers",
	"HopsEast", "OrfluerFlowers", "CypressTwisted", "HedgeShort", "JuniperBush", "SnowdropPatch",
	"Cattails", "PoppyPatch", "SpiderTree", "WaterLily", "CypressStraight", "HedgeTall",
	"HopsSouth", "SugarCanes"
];
// Hues used by the existing rare seed mutation code.
var PlantRareHues = [1117, 1153, 1166, 1158, 1173, 1161];

// Resolve the plant type from the canonical seed section or its existing legacy custom tag.
function GetSeedType( seed )
{
	var section = String( seed.sectionID ).toLowerCase();
	// Preserve support for seeds saved with the older PoppieSeed and uncommon bonsai tags.
	var legacy = { 2: "PoppieSeed", 20: "UncommonGreenBonsai", 21: "UncommonPinkBonsai" };
	// Loop through the seed definitions to find the matching section or tag.
	for( var n = 1; n < PlantSeedDefinitions.length; n++ )
	{
		if( section == PlantSeedDefinitions[n].toLowerCase() || seed.GetTag( legacy[n] || PlantSeedDefinitions[n] ) == 1 )
			return n;
	}
	return 0; // No valid plant type was found.
}

// Called by seed.js when a player targets a bowl of prepared dirt.
function PlantSeed( pUser, seed, bowl )
{
	// That must be in your pack for you to use it; recheck the seed after the targeting cursor returns.
	if( !ValidateObject( pUser ) || !ValidateObject( seed ) || !seed.isItem || !pUser.socket ||
		GetPackOwner( seed, 0 ) != pUser || seed.id != 0x0dcf || seed.amount < 1 )
		return false;
	var socket = pUser.socket;
	// The bowl must be in the player's backpack or locked down in a house they own.
	if( !CanUsePlant( pUser, bowl ))
	{
		socket.SysMessage( "Choose a prepared bowl of dirt you own." );
		return false;
	}
	// Check that the target is a full bowl of prepared soil, with no seed already planted or fully grown plant.
	var info = String( bowl.GetTag( "PlantInfo" )).split( "," );
	if( info.length != 4 || info[0] != 0 || bowl.GetTag( "PlantStage" ) != 14 || bowl.id != 0x1602 )
	{
		socket.SysMessage( "You must use a seed on an empty bowl of prepared soil." ); // You must use a seed on some prepared soil!
		return false;
	}
	if( Number( bowl.GetTag( "water" )) < 2 ) // Not enough water.
	{
		socket.SysMessage( GetDictionaryEntry( 19140, socket.language )); // The dirt needs to be softened first.
		return false;
	}
	// Find the existing seed's plant type before modifying the bowl.
	var type = GetSeedType( seed );
	if( !type ) return false; // Handle an unrecognized or invalid plant type.
	var hue = seed.colour;
	// PlantInfo: plant type, name, color/hue and fertile dirt flag.
	bowl.SetTag( "PlantInfo", type + "," + String( seed.name ).replace( /,/g, " " ) + "," + hue + "," + ( info[3] == 1 ? 1 : 0 ));
	bowl.SetTag( "PlantStage", 1 ); // Seed.
	// PlantCross: pollinated flag, offspring breed, crossable flag.
	bowl.SetTag( "PlantCross", "0," + type + "," + ( type <= 17 ? 1 : 0 ));
	bowl.SetTag( "Seed", "0," + ( type <= 17 ? 8 : 0 ) + "," + hue ); // Available seeds, remaining seed yield, color/hue.
	// Initialize resource yield counters (available, remaining), and clear pollination and mutation state.
	bowl.SetTag( "PlantHarvest", "0,8" );
	bowl.SetTag( "PlantResources", "0," + ( info[3] == 1 ? 8 : 0 ));
	bowl.SetTag( "PlantRareSeeds", null );
	bowl.SetTag( "PlantPollinationMode", null );
	// Reset health, potions and infections to their starting values.
	bowl.health = bowl.maxhp;
	bowl.SetTag( "PlantHealth", 13 );
	bowl.SetTag( "Potions", "0,0,0,0" );
	bowl.SetTag( "Infections", "0,0,0,0" );
	// Begin the 23-hour growth cycle; cancel any obsolete growth timer first.
	bowl.KillJSTimer( 1, scriptID );
	SchedulePlantGrowth( bowl, PlantDelayTimer );
	// Consume one seed after the bowl is successfully initialized.
	if( seed.amount > 1 ) seed.amount--;
	else seed.Delete();
	bowl.Refresh();
	socket.SysMessage( GetDictionaryEntry( 19141, socket.language )); // You plant the seed in the bowl of dirt.
	return true;
}

// PlantRareSeeds stores pending mutations as comma-separated breed:hue pairs.
function GetRareSeeds( plant )
{
	var entries = String( plant.GetTag( "PlantRareSeeds" ) || "" ).split( "," );
	var result = [];
	for( var n = 0; n < entries.length && result.length < 8; n++ )
	{
		var pair = entries[n].split( ":" );
		var type = Number( pair[0] ), hue = Number( pair[1] );
		if( pair.length == 2 && PlantSeedDefinitions[type] && hue >= 0 && hue <= 0x3fff && hue == Math.floor( hue ))
			result.push( type + ":" + hue );
	}
	return result;
}

// Produce seeds only after pollination, while the plant still has seed yield remaining.
function ProducePlantSeed( plant, seeds, crossed, fertile )
{
	if( crossed[2] != 1 || crossed[0] != 1 || Number( seeds[1] ) <= 0 || !PlantSeedDefinitions[Number( crossed[1] )])
		return;
	var rare = GetRareSeeds( plant );
	// A mutation replaces one ordinary seed, rather than granting an extra yield.
	var chance = plant.GetTag( "PlantPollinationMode" ) == "cross" ? 0.10 : 0.03;
	if( fertile ) chance += 0.05;
	if( Math.random() < chance && rare.length < 8 )
	{
		var roll = Math.random();
		var type = Number( crossed[1] );
		var hue = Number( seeds[2] ) || 0;
		if( roll < 0.20 ) hue = PlantRareHues[Math.floor( Math.random() * PlantRareHues.length )];
		else if( roll < 0.65 ) type = 26 + Math.floor( Math.random() * 17 );
		else if( roll < 0.90 ) type = 18 + Math.floor( Math.random() * 4 );
		else if( roll < 0.98 ) type = 22 + Math.floor( Math.random() * 2 );
		else type = 24 + Math.floor( Math.random() * 2 );
		rare.push( type + ":" + hue );
		plant.SetTag( "PlantRareSeeds", rare.join( "," ));
	}
	else seeds[0] = Number( seeds[0] ) + 1;
	seeds[1] = Number( seeds[1] ) - 1;
	plant.SetTag( "Seed", seeds.join( "," ));
}

// Shared ownership and lockdown checks for every plant action.
/** @type { ( user: Character, iUsing: Item ) => boolean } */
function CanUsePlant( pUser, iUsed )
{
	if( !ValidateObject( pUser ) || !ValidateObject( iUsed ) || !iUsed.isItem || !iUsed.GetTag( "PlantInfo" ))
		return false;
	// Plants carried by the player can be accessed directly.
	if( GetPackOwner( iUsed, 0 ) == pUser )
		return true;
	// Otherwise require a locked-down plant within reach of its authorized house owner.
	var multi = iUsed.multi;
	return iUsed.movable == 3 && pUser.InRange( iUsed, 2 ) && pUser.worldnumber == iUsed.worldnumber && pUser.instanceID == iUsed.instanceID && ValidateObject( multi ) && ( multi.IsOnOwnerList( pUser ) || ( ValidateObject( multi.owner ) && ( multi.owner == pUser || ( GetServerSetting( "COOWNHOUSESONSAMEACCOUNT" ) && multi.owner.accountNum == pUser.accountNum ))));
}

// Save the next growth timestamp so a missing timer can be restored when the plant is used.
function SchedulePlantGrowth( plant, delay )
{
	plant.SetTag( "PlantNextGrowth", String( Date.now() + delay ));
	plant.StartTimer( delay, 1, scriptID );
}

/** @type { ( user: Character, iUsing: Item ) => boolean } */
function onUseChecked( pUser, iUsed )
{
	var socket = pUser.socket;
	if( !socket )
		return false;
	if( !CanUsePlant( pUser, iUsed ))
	{
		socket.SysMessage( GetDictionaryEntry( 19110, socket.language )); // You must have the item in your backpack or locked down in order to use it.
		return false;
	}
	var stage = parseInt( iUsed.GetTag( "PlantStage" ), 10 );
	// Re-arm the growth timer for an active plant if it was not restored, e.g. after a server restart.
	if( stage >= 1 && stage <= 9 && iUsed.GetJSTimer( 1, scriptID ) == 0 )
	{
		var due = Number( iUsed.GetTag( "PlantNextGrowth" ));
		var delay = due > 0 ? Math.max( 1, due - Date.now() ) : PlantDelayTimer;
		SchedulePlantGrowth( iUsed, Math.min( PlantDelayTimer, delay ));
	}
	socket.tempObj = iUsed;
	socket.CloseGump( scriptID + 0xffff, 0 );
	PlantBowlGump( pUser, iUsed );
	return false;
}

/** @type { ( thingCreated: BaseObject, thingType: 0 | 1 ) => void } */
function onCreateDFN( objMade, objType )
{
	// This function initializes default settings when creating a new object, especially for objects like a bowl of dirt.
	// If the object type is 0 (representing a bowl of dirt), the function checks if the object has specific plant information and stage.
	if( objType == 0 )
	{
		// Retrieves plant information and stage tags from the object.
		var plantInfo = objMade.GetTag( "PlantInfo" );
		var plantStage = objMade.GetTag( "PlantStage" );

		// If the object lacks plant information, or if its stage is not set or not equal to 14 (representing dirt), it sets the stage to 14.
		if( !plantInfo )
		{
			if( plantStage != 14 || !plantStage )
			{
				// Sets the stage of the object to represent dirt.
				objMade.SetTag( "PlantStage", 14 );
			}

			// Sets default values for plant information, potions, and infections tags.
			objMade.SetTag( "PlantInfo", 0 + "," + 0 + "," + 0 + "," + 0 );
			objMade.SetTag( "Potions", 0 + "," + 0 + "," + 0 + "," + 0 );
			objMade.SetTag( "Infections", 0 + "," + 0 + "," + 0 + "," + 0 );

			// Stops further execution as default settings have been applied.
			return false;
		}
	}
}

function PlantBowlGump( pUser, iUsed )
{
	var PlantGump = new Gump;
	var socket = pUser.socket;

	var potionInfo = iUsed.GetTag( "Potions" );
	var infection = iUsed.GetTag( "Infections" );
	var waterLevel = parseInt( iUsed.GetTag( "water" ), 10 ) || 0;
	var plantStage = iUsed.GetTag( "PlantStage" );

	if( !potionInfo || !infection )
	{
		return false;
	}

	var potionLength = potionInfo.split( "," );
	var infectionLength = infection.split( "," );
	if( potionLength.length != 4 || infectionLength.length != 4 )
	{
		return false;
	}

	var greaterPoison = parseInt( potionLength[0] );
	var greaterCure = parseInt( potionLength[1] );
	var greaterHeal = parseInt( potionLength[2] );
	var greaterStrength = parseInt( potionLength[3] );

	var infestationLevel = parseInt( infectionLength[0] );
	var fungusLevel = parseInt( infectionLength[1] );
	var poisonLevel = parseInt( infectionLength[2] );
	var diseaseLevel = parseInt( infectionLength[3] );

	DrawBackground( PlantGump );
	DrawPlant( PlantGump, iUsed );

	PlantGump.AddButton( 71, 67, 0xD4, 0xD4, 1, 1, 1 ); // Reproduction menu
	PlantGump.AddPicture( 59, 68, 0xD08 );

	PlantGump.AddButton( 71, 91, 0xD4, 0xD4, 2, 2, 2 ); // infestation
	PlantGump.AddPicture( 8, 96, 0x372 );
	AddPlus( PlantGump, 95, 92, infestationLevel );

	PlantGump.AddButton( 71, 115, 0xD4, 0xD4, 3, 3, 3 ); // fungus
	PlantGump.AddPicture( 58, 115, 0xD16 );
	AddPlus( PlantGump, 95, 116, fungusLevel );

	PlantGump.AddButton( 71, 139, 0xD4, 0xD4, 4, 4, 4 ); // poison
	PlantGump.AddPicture( 59, 143, 0x1AE4 );
	AddPlus( PlantGump, 95, 140, poisonLevel );

	PlantGump.AddButton( 71, 163, 0xD4, 0xD4, 5, 5, 5 ); // disease
	PlantGump.AddPicture( 55, 167, 0x1727 );
	AddPlus( PlantGump, 95, 164, diseaseLevel );

	PlantGump.AddButton( 209, 67, 0xD4, 0xD4, 6, 6, 6 ); // water
	PlantGump.AddPicture( 193, 67, 0x1F9D );
	AddWaterLevel( PlantGump, 196, 67, waterLevel );

	PlantGump.AddButton( 209, 91, 0xD4, 0xD4, 7, 7, 7 ); // poison potion
	PlantGump.AddPicture( 201, 91, 0xF0A );
	PlantGump.AddText( 196, 91, 0x835, greaterPoison );

	PlantGump.AddButton( 209, 115, 0xD4, 0xD4, 8, 8, 8 ); // Cure potion
	PlantGump.AddPicture( 201, 115, 0xF07 );
	PlantGump.AddText( 196, 115, 0x835, greaterCure );

	PlantGump.AddButton( 209, 139, 0xD4, 0xD4, 9, 9, 9 ); // Heal potion
	PlantGump.AddPicture( 201, 139, 0xF0C );
	PlantGump.AddText( 196, 139, 0x835, greaterHeal );

	PlantGump.AddButton( 209, 163, 0xD4, 0xD4, 10, 10, 10 ); // Strength potion
	PlantGump.AddPicture( 201, 163, 0xF09 );
	PlantGump.AddText( 196, 163, 0x835, greaterStrength );

	PlantGump.AddGump( 48, 47, 0xD2 );
	if( plantStage >= 1 && plantStage <= 9 )
	{
		PlantGump.AddText(54, 47, 0x835, plantStage.toString() );
	}

	PlantGump.AddGump( 232, 47, 0xD2 );
	AddGrowthIndicator( PlantGump, iUsed );

	PlantGump.AddButton( 48, 183, 0xD2, 0xD2, 11, 11, 11 ); // Help
	PlantGump.AddText( 54, 183, 0x835, "?" );
	PlantGump.AddButton( 232, 183, 0xD4, 0xD4, 12, 12, 12 ); // Empty the bowl
	PlantGump.AddPicture( 219, 180, 0x15FD );
	PlantGump.Send( socket );
	PlantGump.Free();
}

function DrawBackground( PlantGump )
{
	PlantGump.AddBackground( 50, 50, 200, 150, 0xE10 );
	PlantGump.AddPicture( 45, 45, 0xCEF );
	PlantGump.AddPicture( 45, 118, 0xCF0 );
	PlantGump.AddPicture( 211, 45, 0xCEB );
	PlantGump.AddPicture( 211, 118, 0xCEC );
	return;
}

function AddPlus( PlantGump, x, y, Level )
{
	if( Level == 1 )
		PlantGump.AddText( x, y, 0x35, "+" );
	if( Level == 2 )
		PlantGump.AddText( x, y, 0x21, "+" );
	return;
}

function AddWaterLevel( PlantGump, x, y, Level )
{
	var addPlusMinus = "";
	var addHue = 0;
	switch (Level)
	{
		case 0: // severely under-watered.
			addHue = 0x21;
			addPlusMinus = "-";
			break;
		case 1: // slightly under-watered
			addHue = 0x35;
			addPlusMinus = "-";
			break;
		case 3: // slightly over-watered
			addHue = 0x35;
			addPlusMinus = "+";
			break;
		case 4: // severely over-watered
			addHue = 0x21;
			addPlusMinus = "+";
			break;
	}
	if(  addPlusMinus != 0 )
	{
		PlantGump.AddText(x, y, addHue, addPlusMinus );
	}
	return;
}

function HealthStatus( myPlant )
{
	var maxhealth = Math.max( 1, myPlant.maxhp );
	var health = ( myPlant.health / maxhealth ) * 100;

	var plantHealth = 0;

	if( health < 33 )
	{
		plantHealth = 10; // Dying
	}
	else if( health < 66 )
	{
		plantHealth = 11; // Wilted
	} 
	else if( health < 100 )
	{
		plantHealth = 12; // Healthy
	} 
	else
	{
		plantHealth = 13; // Vibrant
	}

	myPlant.SetTag( "PlantHealth", plantHealth );
}

function PlantDamage( iUsed )
{
	var infection = iUsed.GetTag( "Infections" );

	if( !infection )
		return false;

	var infectionLevels = infection.split( "," );
	if( infectionLevels.length != 4 )
		return false;

	var damage = 0;

	for( var i = 0; i < 4; i++ ) 
	{
		var level = parseInt( infectionLevels[i] );
		if( level > 0 )
			damage += level * RandomNumber( 3, 6 );
	}

	var waterLevel = parseInt( iUsed.GetTag( "water" ), 10 ) || 0;
	if( waterLevel >= 3 || waterLevel <= 1 ) 
	{
		damage += Math.abs( 2 - waterLevel ) * RandomNumber( 3, 6 );
	}

	// Ensure health doesn't go below 0
	iUsed.health = Math.max( 0, iUsed.health - damage );
}

function AddGrowthIndicator( PlantGump, iUsed )
{
	var plantInfo = iUsed.GetTag( "PlantInfo" )
	var plantStage = iUsed.GetTag( "PlantStage" )

	if( !plantInfo ) 
	{
		return false;
	}

	var infoLength = plantInfo.split( "," );
	if( infoLength.length != 4 )
		return false;

	var fertialeDirt = parseInt( infoLength[3] );

	if( plantStage >= 1 && plantStage <= 9)
	{
		const gi = iUsed.GetTag( "PlantHealth" );
		
		if( iUsed.movable != 3 && !ValidateObject( GetPackOwner( iUsed, 0 )))
		{
			PlantGump.AddText(239, 47, 0x21, "!" );
		}
		else if( gi >= 10 && gi <= 11 )
		{
			PlantGump.AddText( 239, 47, 0x21, "-" ); //Not Healthy
		}
		//else if(growthdelay) this takes place on server restart.
		//PlantGump.AddText(239, 47, 0x35, "-");// delay
		else if( plantStage == 9 )
		{
			PlantGump.AddText( 239, 47, 0x3, "+" ); // Blue + : The plant successfully grew.
		}// Green + : The plant successfully grew, and got an extra bonus growth from being planted in fertile dirt.
		else if( fertialeDirt == 1 )
		{
			PlantGump.AddText( 239, 47, 0x3F, "+" ); // Double Grown
		}
		return;
	}
}

function Die( myPlant )
{
	// Check if the plant's stage is at its maximum value or beyond (representing a fully grown/dead plant)
	if( myPlant.GetTag( "PlantStage" ) >= 9 )
	{
		// Set the plant's stage to represent dead twigs
		myPlant.SetTag( "PlantStage", 20 ); //dead twigs
		// Change the plant's attributes to represent twigs
		myPlant.id = 0x1B9D; // twig ID
		myPlant.colour = 0; // twig color
		myPlant.name = "twigs"; // twig name
		// Reset the plant's attributes and state
		ResetPlant( myPlant );
	}
	else // If the plant is not fully grown/dead
	{
		// Change the plant's attributes to represent a bowl of dirt
		myPlant.id = 0x1602; // dirt ID
		myPlant.colour = 0; // dirt color
		myPlant.name = "a bowl of dirt"; // dirt name
		myPlant.health = myPlant.maxhp; // reset the plant's health
		// Clear various tags related to plant state
		myPlant.SetTag( "water", 0 );
		myPlant.SetTag( "PlantNextGrowth", null );
		myPlant.SetTag( "PlantInfo", 0 + "," + 0 + "," + 0 + "," + 0 );
		myPlant.SetTag( "Potions", 0 + "," + 0 + "," + 0 + "," + 0 );
		myPlant.SetTag( "Infections", 0 + "," + 0 + "," + 0 + "," + 0 );
		myPlant.SetTag( "PlantCross", null );
		myPlant.SetTag( "PlantHealth", null );
		myPlant.SetTag( "Seed", null );
		myPlant.SetTag( "PlantResources", null );
		myPlant.SetTag( "PlantHarvest", null );
		myPlant.SetTag( "PlantRareSeeds", null );
		myPlant.SetTag( "PlantPollinationMode", null );
		// Set the plant's stage to represent dirt
		myPlant.SetTag("PlantStage", 14);//dirt
		// Add a script trigger (presumably for further processing)
		myPlant.AddScriptTrigger( scriptID );
		// Kill any timers associated with the plant (presumably for growth or other processes)
		myPlant.KillJSTimer( 1, scriptID );
	}

	return; // End the function
}

function GrowthCheck( myPlant )
{
	var waterLevel = parseInt( myPlant.GetTag( "water" ), 10 ) || 0;
	var infection = myPlant.GetTag( "Infections" );
	var potionInfo = myPlant.GetTag( "Potions" );
	var plantInfo = myPlant.GetTag( "PlantInfo" );

	if( !plantInfo || !potionInfo || !infection ) return;
	var infoLength = plantInfo.split( "," );
	var potionLength = potionInfo.split( "," );
	var infectionLength = infection.split( "," );

	if( infoLength.length !== 4 || potionLength.length !== 4 || infectionLength.length !== 4)
	{
		return;
	}

	var greaterPoison = parseInt( potionLength[0] );
	var greaterCure = parseInt( potionLength[1] );
	var greaterHeal = parseInt( potionLength[2] );
	var greaterStrength = parseInt( potionLength[3] );

	var infestationLevel = parseInt( infectionLength[0] );
	var fungusLevel = parseInt( infectionLength[1] );
	var poisonLevel = parseInt( infectionLength[2] );
	var diseaseLevel = parseInt( infectionLength[3] );

	var plantType = parseInt( infoLength[0], 10 );
	var plantColor = parseInt( infoLength[2], 10 );

	var infestationChance = 0.30 - greaterStrength * 0.075 + ( waterLevel - 2 ) * 0.10;

	if( [1, 27, 28, 30].indexOf( plantType) !== -1 )
	{
		infestationChance += 0.10;
	}

	if( [21, 5, 38, 10, 42, 43].indexOf( plantColor) !== -1 )
	{
		infestationChance += 0.10;
	}

	if( infestationChance >= Math.random() && infestationLevel < 2 )
	{
		infestationLevel++;
		myPlant.SetTag( "Infections", infestationLevel + "," + fungusLevel + "," + poisonLevel + "," + diseaseLevel );
	}

	var fungusChance = 0.15 - greaterStrength * 0.075 + ( waterLevel - 2 ) * 0.10;

	if( fungusChance >= Math.random() && fungusLevel < 2 )
	{
		fungusLevel++;
		myPlant.SetTag( "Infections", infestationLevel + "," + fungusLevel + "," + poisonLevel + "," + diseaseLevel );
	}

	if( waterLevel > 0 && ( waterLevel >= 2 || 0.9 >= Math.random() ))
	{
		waterLevel--;
		myPlant.SetTag( "water", waterLevel );
	}

	if( greaterPoison > 0 ) 
	{
		greaterPoison--;
		myPlant.SetTag( "Potions", greaterPoison + "," + greaterCure + "," + greaterHeal + "," + greaterStrength );
		poisonLevel = Math.min( 2, poisonLevel + 1 );
		myPlant.SetTag( "Infections", infestationLevel + "," + fungusLevel + "," + poisonLevel + "," + diseaseLevel );
	}

	if( greaterCure > 0 )
	{
		greaterCure--;
		myPlant.SetTag( "Potions", greaterPoison + "," + greaterCure + "," + greaterHeal + "," + greaterStrength );
		diseaseLevel = Math.min( 2, diseaseLevel + 1 );
		myPlant.SetTag( "Infections", infestationLevel + "," + fungusLevel + "," + poisonLevel + "," + diseaseLevel );
	}

	if( greaterStrength > 0 )
	{
		greaterStrength--;
		myPlant.SetTag( "Potions", greaterPoison + "," + greaterCure + "," + greaterHeal + "," + greaterStrength );
	}
}

// Apply stored plant-care potions before evaluating daily growth and damage.
function ApplyPotions( myPlant )
{
	var potionInfo = myPlant.GetTag( "Potions" );
	var infection = myPlant.GetTag( "Infections" );
	if( !potionInfo || !infection )
		return false;
	var potions = potionInfo.split( "," );
	var maladies = infection.split( "," );
	if( potions.length != 4 || maladies.length != 4 )
		return false;
	for( var i = 0; i < 4; i++ )
	{
		potions[i] = Math.max( 0, parseInt( potions[i], 10 ) || 0 );
		maladies[i] = Math.max( 0, parseInt( maladies[i], 10 ) || 0 );
	}
	// Poison potion removes infestation; cure potion removes fungus.
	var used = Math.min( potions[0], maladies[0] );
	potions[0] -= used;
	maladies[0] -= used;
	used = Math.min( potions[1], maladies[1] );
	potions[1] -= used;
	maladies[1] -= used;
	// Greater heal potions are consumed by poison and disease before restoring health.
	for( var i = 2; i <= 3; i++ )
	{
		used = Math.min( potions[2], maladies[i] );
		potions[2] -= used;
		maladies[i] -= used;
	}
	// Remaining healing potions restore health; otherwise a healthy plant with soft soil recovers naturally.
	var heal = 0;
	if( potions[2] > 0 )
	{
		heal = 7;
		potions[2]--;
	}
	else if( maladies[0] + maladies[1] + maladies[2] + maladies[3] == 0 && myPlant.GetTag( "water" ) == 2 )
		heal = 2;
	myPlant.health = Math.min( myPlant.maxhp, myPlant.health + heal );
	myPlant.SetTag( "Potions", potions.join( "," ));
	myPlant.SetTag( "Infections", maladies.join( "," ));
	return true;
}

/** @type { ( tObject: BaseObject, timerId: number ) => void } */
function onTimer( myPlant, timerID )
{
	if( timerID != 1 || !ValidateObject( myPlant ) || !myPlant.isItem )
		return;
	var stage = parseInt( myPlant.GetTag( "PlantStage" ), 10 ); // Starts at stage 1 (seed); stage 9 is mature.
	if( stage < 1 || stage > 9 || isNaN( stage ))
		return;
	var seeds = myPlant.GetTag( "Seed" );
	var crossed = myPlant.GetTag( "PlantCross" );
	var info = myPlant.GetTag( "PlantInfo" );
	if( !seeds || !crossed || !info )
		return;
	seeds = seeds.split( "," );
	crossed = crossed.split( "," );
	info = info.split( "," );
	if( seeds.length != 3 || crossed.length != 3 || info.length != 4 )
		return;
	if( myPlant.health <= 0 )
	{
		Die( myPlant );
		return;
	}
	// Check that the plant is locked down or in a character's pack; otherwise defer growth until it is stored correctly.
	if( myPlant.movable != 3 && !ValidateObject( GetPackOwner( myPlant, 0 )))
	{
		SchedulePlantGrowth( myPlant, PlantDelayTimer );
		return;
	}
	// Apply any stored treatments before the daily plant damage check.
	if( !ApplyPotions( myPlant ))
	{
		SchedulePlantGrowth( myPlant, PlantDelayTimer );
		return;
	}
	PlantDamage( myPlant );
	if( myPlant.health <= 0 )
	{
		Die( myPlant );
		return;
	}
	// Update the health category after applying damage.
	HealthStatus( myPlant );
	var health = myPlant.GetTag( "PlantHealth" );
	if( health == 12 || health == 13 ) // Healthy or vibrant; wilted or dying plants do not grow.
	{
		if( stage < 9 )
		{
			// Double growth in fertile dirt while the current stage is 5 or lower.
			// Continue to the next stage if it does not have fertile dirt or is past stage 5.
			stage = Math.min( 9, stage + ( info[3] == 1 && stage <= 5 ? 2 : 1 ));
			myPlant.SetTag( "PlantStage", stage );
			if( stage == 9 ) PlantBowl( myPlant );
			else if( stage >= 2 ) myPlant.id = 0x1600;
		}
		// Mature plants produce seeds and resources when their soil is properly watered.
		else if( Number( myPlant.GetTag( "water" )) == 2 )
		{
			// Automatically self-pollinate a mature, crossable plant if it has not been pollinated.
			if( crossed[0] == 0 && crossed[2] == 1 )
			{
				crossed[0] = 1;
				myPlant.SetTag( "PlantCross", crossed.join( "," ));
				myPlant.SetTag( "PlantPollinationMode", "self" );
			}
			// Produce Seeds and update remaining resource yields.
			ProducePlantSeed( myPlant, seeds, crossed, info[3] == 1 );
			ProduceHarvest( myPlant, "PlantHarvest", GetSpeciesHarvest( myPlant ));
			ProduceHarvest( myPlant, "PlantResources", GetPlantResources( myPlant ));
		}
	}
	// Apply daily water loss and illness checks, refresh the plant, then schedule its next growth cycle.
	GrowthCheck( myPlant );
	myPlant.Refresh();
	SchedulePlantGrowth( myPlant, PlantDelayTimer );
}

function DrawPlant( PlantGump, iUsed )
{
	var plantStage = iUsed.GetTag( "PlantStage" );
	var plantHealth = iUsed.GetTag( "PlantHealth" )

	if( plantStage >= 0 && plantStage < 9 || plantStage == 14 )
	{
		PlantGump.AddGump( 110, 85, 0x589 );
		if( plantStage <= 14 )
		{
			PlantGump.AddPicture( 122, 94, 0x914 );
			PlantGump.AddPicture( 135, 94, 0x914 );
			PlantGump.AddPicture( 120, 112, 0x914 );
			PlantGump.AddPicture( 135, 112, 0x914 );
		}

		if( plantStage >= 2 && plantStage < 3 )
		{
			PlantGump.AddPicture( 127, 112, 0xC62 );
		}
		if( plantStage == 3 || plantStage == 4 )
		{
			PlantGump.AddPicture( 129, 85, 0xC7E );
		}
		if( plantStage >= 4 && plantStage < 9 )
		{
			PlantGump.AddPicture( 121, 117, 0xC62 );
			PlantGump.AddPicture( 133, 117, 0xC62 );
		}
		if( plantStage >= 5 && plantStage < 9 )
		{
			PlantGump.AddPicture( 110, 100, 0xC62 );
			PlantGump.AddPicture( 140, 100, 0xC62 );
			PlantGump.AddPicture( 110, 130, 0xC62 );
			PlantGump.AddPicture( 140, 130, 0xC62 );
		}
		if( plantStage >= 6 && plantStage < 9 )
		{
			PlantGump.AddPicture( 105, 115, 0xC62 );
			PlantGump.AddPicture( 145, 115, 0xC62 );
			PlantGump.AddPicture( 125, 90, 0xC62 );
			PlantGump.AddPicture( 125, 135, 0xC62 );
		}
	}
	else
	{
		PlantImage( PlantGump, iUsed );
	}

	if( plantStage != 14 ) //BowlOfDirt
	{
		switch( plantHealth )
		{
			case 10:
					PlantGump.AddPicture( 92, 167, 0x1B9D );
					PlantGump.AddPicture( 161, 167, 0x1B9D );
					PlantGump.AddHTMLGump( 136, 167, 42, 20, false, false, "<basefont color=#00FC00>" + "dying" + "</basefont>" );
					break;// Dying
			case 11:
					PlantGump.AddPicture( 91, 164, 0x18E6 );
					PlantGump.AddPicture( 161, 164, 0x18E6 );
					PlantGump.AddHTMLGump( 132, 167, 42, 20, false, false, "<basefont color=#00C207>" + "Wilted" + "</basefont>" );
					break;// Wilted
			case 12:
					PlantGump.AddPicture( 96, 168, 0xC61 );
					PlantGump.AddPicture( 162, 168, 0xC61 );
					PlantGump.AddHTMLGump( 129, 167, 42, 20, false, false, "<basefont color=#008200>" + "Healthy" + "</basefont>" );
					break;// Healthy
			case 13:
					PlantGump.AddPicture( 93, 162, 0x1A99 );
					PlantGump.AddPicture( 162, 162, 0x1A99 );
					PlantGump.AddHTMLGump( 129, 167, 42, 20, false, false, "<basefont color=#0083E0>" + "Vibrant" + "</basefont>" );
					break;// Vibrant
		}
	}
	return;
}

function PlantImage( PlantGump, iUsed )
{
	var plantInfo = iUsed.GetTag( "PlantInfo" )

	if( !plantInfo )
	{
		return false;
	}

	var infoLength = plantInfo.split( "," );
	if( infoLength.length != 4 )
	{
		return false;
	}

	var plantType = parseInt( infoLength[0] );
	var plantColor = parseInt( infoLength[2] );
	var fertialeDirt = parseInt( infoLength[3] );

	var plantArray = {
		"3203": [0, 0], // 0x0c83
		"3206": [0, 0], // 0x0c86
		"3208": [0, 0], // 0x0c88
		"3220": [-15, 0],  // 0xC94
		"3211": [0, 0], // 0xC8B
		"3237": [-8, 0], // 0xCA5
		"3239": [-10, 0], // 0xCA7
		"3223": [-20, 0], // 0xC97
		"3231": [-20, 0], // 0xC9F
		"3238": [-16, -5], // 0xCA6
		"3228": [-5, -10], // 0xC9C
		"3377": [0, -27], // 0xD31
		"3332": [0, 10], // 0xD04
		"3241": [0, 0], // 0xCA9
		"3372": [0, 10], // 0xD2C
		"3366": [0, 10], // 0xD26
		"3367": [0, 10], // 0xD27
		"10460": [-5, 5], //0x28DC
		"10463": [-5, 5], // 0x28DF
		"10461": [-5, 5], // 0x28DD
		"10464": [-5, 5], // 0x28E0
		"10462": [-5, 5], // 0x28DE
		"10465": [-5, 5], // 0x28E1
		"10466": [-5, 5], // 0x28E2
		"10467": [-5, 5], // 0x28E3
		"3365": [0, 0], // 0x0D25
		"6810": [5, 10], // 0x1A9A
		"3204": [0, 0], // 0x0C84
		"6815": [5, 25], // 0x1A9F
		"3265": [0, 0], // 0x0CC1
		"3326": [-45, -35], // 0x0CFE
		"3215": [0, 0], // 0x0C8F
		"3272": [0, 0], // 0x0CC8
		"3214": [-20, 0], // 0x0C8E
		"3255": [0, 0], // 0x0CB7
		"3262": [-20, 0], // 0x0CBE
		"3273": [0, 0], // 0x0CC9
		"3521": [-15, 15], // 0x0DC1
		"3323": [-45, -30], // 0x0CFB
		"3512": [0, -20], // 0x0DB8
		"6817": [10, -25], // 0x1AA1
		"9324": [-25, -20] // 0x246C
	};

	var CampionFlowers = 3203;
	var Poppies = 3206;
	var Snowdrops = 3208;
	var Bulrushes = 3220;
	var Lilies = 3211;
	var PampasGrass = 3237;
	var Rushes = 3239;
	var ElephantEarPlant = 3223;
	var Fern = 3231;
	var PonytailPalm = 3238;
	var SmallPalm = 3228;
	var CenturyPlant = 3377;
	var WaterPlant = 3332;
	var SnakePlant = 3241;
	var PricklyPearCactus = 3372;
	var BarrelCactus = 3366;
	var TribarrelCactus = 3367;
	var CommonGreenBonsai = 10460;
	var CommonPinkBonsai = 10463;
	var UncommonGreenBonsai = 10461;
	var UncommonPinkBonsai = 10464;
	var RareGreenBonsai = 10462;
	var RarePinkBonsai = 10465;
	var ExceptionalBonsai = 10466;
	var ExoticBonsai = 10467;
	var Cactus = 3365;
	var FlaxFlowers = 6810;
	var FoxgloveFlowers = 3204;
	var HopsEast = 6815;
	var OrfluerFlowers = 3265;
	var CypressTwisted = 3326;
	var HedgeShort = 3215;
	var JuniperBush = 3272;
	var SnowdropPatch = 3214;
	var Cattails = 3255;
	var PoppyPatch = 3262;
	var SpiderTree = 3273;
	var WaterLily = 3521;
	var CypressStraight = 3323;
	var HedgeTall = 3512;
	var HopsSouth = 6817;
	var SugarCanes = 9324;

	var plantID = 0;
	var plantNewName = "";
	switch( plantType )
	{
		case 1:
			plantID = CampionFlowers;
			plantNewName = "Campion Flowers";
			break;
		case 2:
			plantID = Poppies;
			plantNewName = "Poppies";
			break;
		case 3:
			plantID = Snowdrops;
			plantNewName = "Snowdrops";
			break;
		case 4:
			plantID = Bulrushes;
			plantNewName = "Bulrushes";
			break;
		case 5:
			plantID = Lilies;
			plantNewName = "Lilies";
			break;
		case 6:
			plantID = PampasGrass;
			plantNewName = "Pampas Grass";
			break;
		case 7:
			plantID = Rushes;
			plantNewName = "Rushes";
			break;
		case 8:
			plantID = ElephantEarPlant;
			plantNewName = "Elephant Ear Plant";
			break;
		case 9:
			plantID = Fern;
			plantNewName = "Fern";
			break;
		case 10:
			plantID = PonytailPalm;
			plantNewName = "Ponytail Palm";
			break;
		case 11:
			plantID = SmallPalm;
			plantNewName = "Small Palm";
			break;
		case 12:
			plantID = CenturyPlant;
			plantNewName = "Century Plant";
			break;
		case 13:
			plantID = WaterPlant;
			plantNewName = "Water Plant";
			break;
		case 14:
			plantID = SnakePlant;
			plantNewName = "Snake Plant";
			break;
		case 15:
			plantID = PricklyPearCactus;
			plantNewName = "Prickly Pear Cactus";
			break;
		case 16:
			plantID = BarrelCactus;
			plantNewName = "Barrel Cactus";
			break;
		case 17:
			plantID = TribarrelCactus;
			plantNewName = "Tribarrel Cactus";
			break;
		case 18:
			plantID = CommonGreenBonsai;
			plantNewName = "Common Green Bonsai";
			break;
		case 19:
			plantID = CommonPinkBonsai;
			plantNewName = "Common Pink Bonsai";
			break;
		case 20:
			plantID = UncommonGreenBonsai;
			plantNewName = "Uncommon Green Bonsai";
			break;
		case 21:
			plantID = UncommonPinkBonsai;
			plantNewName = "Uncommon Pink Bonsai";
			break;
		case 22:
			plantID = RareGreenBonsai;
			plantNewName = "Rare Green Bonsai";
			break;
		case 23:
			plantID = RarePinkBonsai;
			plantNewName = "Rare Pink Bonsai";
			break;
		case 24:
			plantID = ExceptionalBonsai;
			plantNewName = "Exceptional Bonsai";
			break;
		case 25:
			plantID = ExoticBonsai;
			plantNewName = "Exotic Bonsai";
			break;
		case 26:
			plantID = Cactus;
			plantNewName = "Cactus";
			break;
		case 27:
			plantID = FlaxFlowers;
			plantNewName = "Flax Flowers";
			break;
		case 28:
			plantID = FoxgloveFlowers;
			plantNewName = "Foxglove Flowers";
			break;
		case 29:
			plantID = HopsEast;
			plantNewName = "Hops East";
			break;
		case 30:
			plantID = OrfluerFlowers;
			plantNewName = "Orfluer Flowers";
			break;
		case 31:
			plantID = CypressTwisted;
			plantNewName = "Cypress Twisted";
			break;
		case 32:
			plantID = HedgeShort;
			plantNewName = "Hedge Short";
			break;
		case 33:
			plantID = JuniperBush;
			plantNewName = "Juniper Bush";
			break;
		case 34:
			plantID = SnowdropPatch;
			plantNewName = "Snowdrop Patch";
			break;
		case 35:
			plantID = Cattails;
			plantNewName = "Cattails";
			break;
		case 36:
			plantID = PoppyPatch;
			plantNewName = "Poppy Patch";
			break;
		case 37:
			plantID = SpiderTree;
			plantNewName = "Spider Tree";
			break;
		case 38:
			plantID = WaterLily;
			plantNewName = "Water Lily";
			break;
		case 39:
			plantID = CypressStraight;
			plantNewName = "Cypress Straight";
			break;
		case 40:
			plantID = HedgeTall;
			plantNewName = "Hedge Tall";
			break;
		case 41:
			plantID = HopsSouth;
			plantNewName = "Hops South";
			break;
		case 42:
			plantID = SugarCanes;
			plantNewName = "Sugar Canes";
			break;
	}
	if( plantID == CypressTwisted || plantID == CypressStraight )
	{ // The large images for these trees trigger a client crash, so use a smaller, generic tree for gump.
		PlantGump.AddPictureColor( 130 + plantArray[plantID][0], 96 + plantArray[plantID][1], 0x0CCA, plantColor );
	}
	else
	{
		PlantGump.AddPictureColor( 130 + plantArray[plantID][0], 96 + plantArray[plantID][1], plantID, plantColor );
	}
	iUsed.SetTag( "PlantInfo", plantType + "," + plantNewName + "," + plantColor + "," + fertialeDirt );
	return;
}

function PlantBowl( iUsed )
{
	var plantInfo = iUsed.GetTag( "PlantInfo" )

	if( !plantInfo )
	{
		return false;
	}

	var infoLength = plantInfo.split( "," );
	if( infoLength.length != 4 )
	{
		return false;
	}

	var plantType = parseInt( infoLength[0], 10 );
	var plantColor = parseInt( infoLength[2], 10 );
	var fertialeDirt = infoLength[3];

	var CampionFlowers = 3203;
	var Poppies = 3206;
	var Snowdrops = 3208;
	var Bulrushes = 3220;
	var Lilies = 3211;
	var PampasGrass = 3237;
	var Rushes = 3239;
	var ElephantEarPlant = 3223;
	var Fern = 3231;
	var PonytailPalm = 3238;
	var SmallPalm = 3228;
	var CenturyPlant = 3377;
	var WaterPlant = 3332;
	var SnakePlant = 3241;
	var PricklyPearCactus = 3372;
	var BarrelCactus = 3366;
	var TribarrelCactus = 3367;
	var CommonGreenBonsai = 10460;
	var CommonPinkBonsai = 10463;
	var UncommonGreenBonsai = 10461;
	var UncommonPinkBonsai = 10464;
	var RareGreenBonsai = 10462;
	var RarePinkBonsai = 10465;
	var ExceptionalBonsai = 10466;
	var ExoticBonsai = 10467;
	var Cactus = 3365;
	var FlaxFlowers = 6810;
	var FoxgloveFlowers = 3204;
	var HopsEast = 6815;
	var OrfluerFlowers = 3265;
	var CypressTwisted = 3326;
	var HedgeShort = 3215;
	var JuniperBush = 3272;
	var SnowdropPatch = 3214;
	var Cattails = 3255;
	var PoppyPatch = 3262;
	var SpiderTree = 3273;
	var WaterLily = 3521;
	var CypressStraight = 3323;
	var HedgeTall = 3512;
	var HopsSouth = 6817;
	var SugarCanes = 9324;

	var plantID = 0;
	var plantNewName = "";
	switch( plantType )
	{
		case 1:
			plantID = CampionFlowers;
			plantNewName = "Campion Flowers";
			break;
		case 2:
			plantID = Poppies;
			plantNewName = "Poppies";
			break;
		case 3:
			plantID = Snowdrops;
			plantNewName = "Snowdrops";
			break;
		case 4:
			plantID = Bulrushes;
			plantNewName = "Bulrushes";
			break;
		case 5:
			plantID = Lilies;
			plantNewName = "Lilies";
			break;
		case 6:
			plantID = PampasGrass;
			plantNewName = "Pampas Grass";
			break;
		case 7:
			plantID = Rushes;
			plantNewName = "Rushes";
			break;
		case 8:
			plantID = ElephantEarPlant;
			plantNewName = "Elephant Ear Plant";
			break;
		case 9:
			plantID = Fern;
			plantNewName = "Fern";
			break;
		case 10:
			plantID = PonytailPalm;
			plantNewName = "Ponytail Palm";
			break;
		case 11:
			plantID = SmallPalm;
			plantNewName = "Small Palm";
			break;
		case 12:
			plantID = CenturyPlant;
			plantNewName = "Century Plant";
			break;
		case 13:
			plantID = WaterPlant;
			plantNewName = "Water Plant";
			break;
		case 14:
			plantID = SnakePlant;
			plantNewName = "Snake Plant";
			break;
		case 15:
			plantID = PricklyPearCactus;
			plantNewName = "Prickly Pear Cactus";
			break;
		case 16:
			plantID = BarrelCactus;
			plantNewName = "Barrel Cactus";
			break;
		case 17:
			plantID = TribarrelCactus;
			plantNewName = "Tribarrel Cactus";
			break;
		case 18:
			plantID = CommonGreenBonsai;
			plantNewName = "Common Green Bonsai";
			break;
		case 19:
			plantID = CommonPinkBonsai;
			plantNewName = "Common Pink Bonsai";
			break;
		case 20:
			plantID = UncommonGreenBonsai;
			plantNewName = "Uncommon Green Bonsai";
			break;
		case 21:
			plantID = UncommonPinkBonsai;
			plantNewName = "Uncommon Pink Bonsai";
			break;
		case 22:
			plantID = RareGreenBonsai;
			plantNewName = "Rare Green Bonsai";
			break;
		case 23:
			plantID = RarePinkBonsai;
			plantNewName = "Rare Pink Bonsai";
			break;
		case 24:
			plantID = ExceptionalBonsai;
			plantNewName = "Exceptional Bonsai";
			break;
		case 25:
			plantID = ExoticBonsai;
			plantNewName = "Exotic Bonsai";
			break;
		case 26:
			plantID = Cactus;
			plantNewName = "Cactus";
			break;
		case 27:
			plantID = FlaxFlowers;
			plantNewName = "Flax Flowers";
			break;
		case 28:
			plantID = FoxgloveFlowers;
			plantNewName = "Foxglove Flowers";
			break;
		case 29:
			plantID = HopsEast;
			plantNewName = "Hops East";
			break;
		case 30:
			plantID = OrfluerFlowers;
			plantNewName = "Orfluer Flowers";
			break;
		case 31:
			plantID = CypressTwisted;
			plantNewName = "Cypress Twisted";
			break;
		case 32:
			plantID = HedgeShort;
			plantNewName = "Hedge Short";
			break;
		case 33:
			plantID = JuniperBush;
			plantNewName = "Juniper Bush";
			break;
		case 34:
			plantID = SnowdropPatch;
			plantNewName = "Snowdrop Patch";
			break;
		case 35:
			plantID = Cattails;
			plantNewName = "Cattails";
			break;
		case 36:
			plantID = PoppyPatch;
			plantNewName = "Poppy Patch";
			break;
		case 37:
			plantID = SpiderTree;
			plantNewName = "Spider Tree";
			break;
		case 38:
			plantID = WaterLily;
			plantNewName = "Water Lily";
			break;
		case 39:
			plantID = CypressStraight;
			plantNewName = "Cypress Straight";
			break;
		case 40:
			plantID = HedgeTall;
			plantNewName = "Hedge Tall";
			break;
		case 41:
			plantID = HopsSouth;
			plantNewName = "Hops South";
			break;
		case 42:
			plantID = SugarCanes;
			plantNewName = "Sugar Canes";
			break;
	}

	if( !plantID ) return false;
	iUsed.id = plantID;
	iUsed.name = plantNewName;
	// Keep the existing lockdown and container state.
	iUsed.colour = plantColor;
	iUsed.SetTag( "PlantInfo", plantType + "," + plantNewName + "," + plantColor + "," + fertialeDirt );
	iUsed.Refresh();
}

function CodexOFWisdomPacket( socket, topicID )
{
	var helpPacket = new Packet; // Create new packet stream
	helpPacket.ReserveSize( 11 ); // Reserve packet size of 11, which is optimal for packet 0xBF in this case
	helpPacket.WriteByte( 0, 0xBF ); // Write packetID (0xBF) at position 0
	helpPacket.WriteShort( 1, 11 ); // Write total packet length at position 1 (0+WriteByte, or 0+1)
	helpPacket.WriteShort( 3, 0x17 ); // Write subcommand 0x17 (Codex of Wisdom) at position 3 (1+WriteShort, or 0+2)
	helpPacket.WriteByte( 5, 0x01 ); // Write unknown 0x01 at position 5 (3+WriteShort, or 3+2)
	helpPacket.WriteLong( 6, topicID); // Write topicID (???) at position 6 (5+WriteByte, or 5+2)
	helpPacket.WriteByte( 10, 1 ); // Write 0 or 1 at position 10 (6+WriteLong, or 6+4)
	socket.Send( helpPacket );
	helpPacket.Free();
}

/** @type { ( myObj: Socket, pressed: number, gump: GumpData ) => void } */
function onGumpPress( socket, button, PlantGump )
{
	var pUser = socket.currentChar;
	var iUsed = socket.tempObj;
	if( button != 0 && !CanUsePlant( pUser, iUsed )) return;
	var gumpID = scriptID + 0xffff;
	switch( button )
	{
		case 0:
			socket.CloseGump( gumpID, 0 );
			break;// abort and do nothing
		case 1:// Reproduction menu
			if( iUsed.GetTag( "PlantStage" ) >= 1 && iUsed.GetTag( "PlantStage" ) <= 9 )
			{
				ReproductionGump( pUser, iUsed );
			}
			else
			{
				socket.SysMessage( GetDictionaryEntry( 19111, socket.language ));//You need to plant a seed in the bowl first
				onUseChecked( pUser, iUsed );
			}
			break;
		case 2:// infestation
			onUseChecked( pUser, iUsed );
			CodexOFWisdomPacket( socket, 54 );
			break;
		case 3:// fungus
			onUseChecked( pUser, iUsed );
			CodexOFWisdomPacket( socket, 56 );
			break;
		case 4:// poison
			onUseChecked( pUser, iUsed );
			CodexOFWisdomPacket( socket, 58 );
			break;
		case 5:// disease
			onUseChecked( pUser, iUsed );
			CodexOFWisdomPacket( socket, 60 );
			break;
		case 6:// water
			addWater( pUser, iUsed );
			onUseChecked( pUser, iUsed );
			break;
		case 7:// poison potion
			addPotion( pUser, iUsed, 7 );
			break;
		case 8:// Cure potion
			addPotion( pUser, iUsed, 8 );
			break;
		case 9:// Heal potion
			addPotion( pUser, iUsed, 9 );
			break;
		case 10:// Strength potion
			addPotion( pUser, iUsed, 10 );
			break;
		case 11:// Help
			onUseChecked( pUser, iUsed );
			CodexOFWisdomPacket( socket, 48 );
			break;
		case 12:// Empty the bowl
			socket.CloseGump( gumpID, 0 );
			EmptyBowlGump( pUser, iUsed );
			break;
		case 13:// Empty Bowl Help
			EmptyBowlGump( pUser, iUsed );
			CodexOFWisdomPacket( socket, 71 );
			break;
		case 14:// Cancel Plant Bowl Gump
			onUseChecked( pUser, iUsed );
			break;
		case 15:// Okay Empty Bowl
			var emptyBowl = CreateDFNItem( pUser.socket, pUser, "emptyplantbowl", 1, "ITEM", true, 0 );
			if( !ValidateObject( emptyBowl )) return;
			if( iUsed.GetTag( "PlantStage" ) == 1 && !GatherSeeds( pUser, iUsed, true ))
			{
				emptyBowl.Delete();
				return;
			}
			iUsed.KillJSTimer( 1, scriptID );
			iUsed.Delete();
			break;
		case 16:// Main Plant Gump
			onUseChecked( pUser, iUsed );
			break;
		case 17:// Set to decorative
			if( iUsed.GetTag( "PlantStage" ) != 9 ) return;
			SetToDecorativeGump( pUser, iUsed );
			break;
		case 18:// Pollination
			CodexOFWisdomPacket( socket, 67 );
			break;
		case 19:// Resources
			CodexOFWisdomPacket( socket, 69 );
			break;
		case 20:// Seeds
			CodexOFWisdomPacket( socket, 68 );
			break;
		case 21:// Gather pollen
			PollinatePlant( pUser, iUsed );
			break;
		case 22:// Gather Resources
			GatherResources( pUser, iUsed );
			ReproductionGump( pUser, iUsed );
			break;
		case 23:// Gather seeds
			if( iUsed.GetTag( "PlantStage" ) == 9 ) GatherSeeds( pUser, iUsed );
			ReproductionGump( pUser, iUsed );
			break;
		case 27:// Gather fertile soil
			GatherResources( pUser, iUsed, true );
			ReproductionGump( pUser, iUsed );
			break;
		case 24:// Cancel set decorative
			ReproductionGump( pUser, iUsed );
			break;
		case 25:
			CodexOFWisdomPacket( socket, 70 );
			break;
		case 26:
			if( iUsed.GetTag( "PlantStage" ) != 9 ) return;
			iUsed.SetTag( "PlantStage", 19 );//DecorativePlant
			socket.CloseGump( gumpID, 0 );
			socket.SysMessage( GetDictionaryEntry( 19112, socket.language ));//You prune the plant. This plant will no longer produce resources or seeds, but will require no upkeep.
			ResetPlant( iUsed );
			iUsed.Refresh();
			break;
	default:		break;
	}
}

function ResetPlant( iUsed )
{
	iUsed.SetTag( "water", null );
	iUsed.SetTag( "PlantNextGrowth", null );
	iUsed.SetTag( "PlantInfo", null );
	iUsed.SetTag( "Potions", null );
	iUsed.SetTag( "Infections", null );
	iUsed.SetTag( "PlantCross", null );
	iUsed.SetTag( "PlantHealth", null );
	iUsed.SetTag( "Seed", null );
	iUsed.SetTag( "PlantResources", null );
	iUsed.SetTag( "PlantHarvest", null );
	iUsed.SetTag( "PlantRareSeeds", null );
	iUsed.SetTag( "PlantPollinationMode", null );
	iUsed.RemoveScriptTrigger( scriptID );
	iUsed.KillJSTimer( 1, scriptID );
}

function PollinatePlant( pUser, iUsed )
{
	pUser.socket.tempObj = iUsed;
	var socket = pUser.socket;
	var status = iUsed.GetTag( "PlantStage" );
	var CrossedPlants = iUsed.GetTag( "PlantCross" );
	var plantHealth = iUsed.GetTag( "PlantHealth" );

	if( !CrossedPlants || CrossedPlants.split( "," ).length != 3 || CrossedPlants.split( "," )[2] != 1 )
	{
		socket.SysMessage( GetDictionaryEntry( 19113, socket.language ));//You cannot gather pollen from a mutated plant!
		return false;
	}
	else if( status < 7 || status > 9 )
	{
		socket.SysMessage( GetDictionaryEntry( 19114, socket.language ));//Too early to gather pollen
		return false;
	}
	else if( ( plantHealth != 12 && plantHealth != 13 ) )//wilted or dying
	{
		socket.SysMessage( GetDictionaryEntry( 19115, socket.language ));//You cannot gather pollen from an unhealthy plant!
		return false;
	}
	else
		pUser.CustomTarget( 1, GetDictionaryEntry( 19116, socket.language ));//Target the plant you wish to cross-pollinate to.
}

/** @type { ( tSock: Socket, target: Character | Item | null ) => void } */
function onCallback1( pSock, myTarget )
{
	var iUsed = pSock.tempObj;
	var pUser = pSock.currentChar;
	if( pSock.GetByte( 11 ) == 255 || !CanUsePlant( pUser, iUsed )) return false;
	if( !CanUsePlant( pUser, myTarget ))
	{
		pSock.SysMessage( "Choose another living plant you own." );
		return false;
	}
	var status = iUsed.GetTag( "PlantStage" );
	var iCrossedPlants = iUsed.GetTag( "PlantCross" )
	var plantHealth = iUsed.GetTag( "PlantHealth" )

	if( !iCrossedPlants || iCrossedPlants.split( "," ).length != 3 || iCrossedPlants.split( "," )[2] != 1 )
	{
		pSock.SysMessage( GetDictionaryEntry( 19113, pSock.language ));//You cannot gather pollen from a mutated plant!
		return false;
	}
	if( status < 7 || status > 9 ) 
	{
		pSock.SysMessage( GetDictionaryEntry( 19114, pSock.language ));
		return false;
	}
	else if( ( plantHealth != 12 && plantHealth != 13 ) )//wilted or dying
	{
		pSock.SysMessage( GetDictionaryEntry( 19115, pSock.language ));//You cannot gather pollen from an unhealthy plant!
		return false;
	}
	else if( status > 9) 
	{
		pSock.SysMessage( GetDictionaryEntry( 19117, pSock.language ));//You can only pollinate other specially grown plants!
		return false;
	}
	else
	{
		var tstatus = myTarget.GetTag( "PlantStage" );
		var tCrossedPlants = myTarget.GetTag( "PlantCross" );
		var tplantHealth = myTarget.GetTag( "PlantHealth" );

		if( !tCrossedPlants )
		{
			pSock.SysMessage( GetDictionaryEntry( 19113, pSock.language ));//You cannot gather pollen from a mutated plant!
			return false;
		}

		var Crossed = tCrossedPlants.split( "," );
		if( Crossed.length != 3 )
		{
			return false;
		}

		var Pollinated = parseInt( Crossed[0] );
		var SeedBreed = parseInt( Crossed[1] );
		var crossAble = parseInt( Crossed[2] );

		if( tstatus < 7 )
		{
			pSock.SysMessage( GetDictionaryEntry( 19118, pSock.language ));//This plant is not in the flowering stage. You cannot pollinate it!
			return false;
		}
		else if( ( tplantHealth != 12 && tplantHealth != 13 ) )//wilted or dying
		{
			pSock.SysMessage( GetDictionaryEntry( 19119, pSock.language ));//You cannot pollinate an unhealthy plant!
			return false;
		}
		else if( tstatus > 9 )
		{
			pSock.SysMessage( GetDictionaryEntry( 19117, pSock.language ));//You can only pollinate other specially grown plants!
			return false;
		}
		else if( crossAble == 0 ) 
		{
			pSock.SysMessage( GetDictionaryEntry( 19120, pSock.language ));//You cannot cross-pollinate with a mutated plant!
			return false;
		}
		else if( Pollinated == 1) 
		{
			pSock.SysMessage( GetDictionaryEntry( 19121, pSock.language ));//This plant has already been pollinated!
		}
		else
		{
			var sourceInfo = String( iUsed.GetTag( "PlantInfo" )).split( "," );
			var targetInfo = String( myTarget.GetTag( "PlantInfo" )).split( "," );
			var sourceType = Number( sourceInfo[0] ), targetType = Number( targetInfo[0] );
			if( sourceInfo.length != 4 || targetInfo.length != 4 || sourceType < 1 || sourceType > 17 ||
				targetType < 1 || targetType > 17 || !PlantSeedDefinitions[sourceType] || !PlantSeedDefinitions[targetType] )
				return false;
			if( !SeedColorsSet( myTarget, iUsed ) || !CrossPollinateTable( myTarget, iUsed, pSock )) return false;
			myTarget.SetTag( "PlantPollinationMode", myTarget == iUsed ? "self" : "cross" );
			// 19122: You pollinate the plant with its own pollen.
			// 19123: You successfully cross-pollinate the plant.
			pSock.SysMessage( GetDictionaryEntry( myTarget == iUsed ? 19122 : 19123, pSock.language ));
			ReproductionGump( pUser, myTarget );
		}
	}
}

function CrossPollinateTable( myTarget, iUsed, pSock )
{
	var iinfo = iUsed.GetTag( "PlantInfo" )
	var tinfo = myTarget.GetTag( "PlantInfo" );

	if( !iinfo || !tinfo )
	{
		return false;
	}

	var icrossLength = iinfo.split( "," );
	var tcrossLength = tinfo.split( "," );
	if( icrossLength.length != 4 || tcrossLength.length != 4 )
	{
		return false;
	}

	var cross = Math.min( Number( icrossLength[0] ), Number( tcrossLength[0] ));
	var cross2 = Math.max( Number( icrossLength[0] ), Number( tcrossLength[0] ));

	var setcross = 0;

	if( cross == 1 && cross2 == 1)
		setcross = 1; // CampionFlowerSeed

	if( cross == 2 && cross2 == 2)//Poppies + Poppies
		setcross = 2;// PoppieSeed

	if( cross == 1 && cross2 == 3)//Campion Flowers + Snowdrops
		setcross = 2;// PoppieSeed

	if( cross == 3 && cross2 == 3)//Snowdrops + Snowdrops
		setcross = 3;//SnowdropSeed

	if( cross == 2 && cross2 == 4)//Poppies + Bulrushes
		setcross = 3;//SnowdropSeed

	if( cross == 1 && cross2 == 5)//Campion Flowers + Lilies
		setcross = 3;//SnowdropSeed

	if( cross == 4 && cross2 == 4)//Bulrushes + Bulrushes
		setcross = 4;//BulrusheSeed

	if( cross == 3 && cross2 == 5)//Snowdrops + Lilies
		setcross = 4;//BulrusheSeed

	if( cross == 2 && cross2 == 6)//Poppies + Pampas Grass
		setcross = 4;//BulrusheSeed

	if( cross == 1 && cross2 == 7)//Campion Flowers + Rushes
		setcross = 4;//BulrusheSeed

	if( cross == 5 && cross2 == 5)//Lilies + Lilies
		setcross = 5;//LilieSeed

	if( cross == 4 && cross2 == 6)//Bulrushes + Pampas Grass
		setcross = 5;//LilieSeed

	if( cross == 3 && cross2 == 7)//Snowdrops + Rushes
		setcross = 5;//LilieSeed

	if( cross == 2 && cross2 == 8)//Poppies + Elephant Ear Plant
		setcross = 5;//LilieSeed

	if( cross == 1 && cross2 == 9)//Campion Flowers + Fern
		setcross = 5;//LilieSeed

	if( cross == 6 && cross2 == 6)//Pampas Grass + Pampas Grass
		setcross = 6;//PampasGrassSeed

	if( cross == 5 && cross2 == 7)//Lilies + Rushes
		setcross = 6;//PampasGrassSeed

	if( cross == 4 && cross2 == 8)//Bulrushes + Elephant Ear Plant
		setcross = 6;//PampasGrassSeed

	if( cross == 3 && cross2 == 9)//Snowdrops + Fern
		setcross = 6;//PampasGrassSeed

	if( cross == 2 && cross2 == 10)//Poppies + Ponytail Palm
		setcross = 6;//PampasGrassSeed

	if( cross == 1 && cross2 == 11)//Campion Flowers + Small Palm
		setcross = 6;//PampasGrassSeed

	if( cross == 7 && cross2 == 7)//Rushes + Rushes
		setcross = 7;//RusheSeed

	if( cross == 6 && cross2 == 8)//Pampas Grass + Elephant Ear Plant
		setcross = 7;//RusheSeed

	if( cross == 5 && cross2 == 9)//Lilies + Fern
		setcross = 7;//RusheSeed

	if( cross == 4 && cross2 == 10)//Bulrushes + Ponytail Palm
		setcross = 7;//RusheSeed

	if( cross == 3 && cross2 == 11)//Snowdrops + Small Palm
		setcross = 7;//RusheSeed

	if( cross == 2 && cross2 == 12)//Poppies + Century Plant
		setcross = 7;//RusheSeed

	if( cross == 1 && cross2 == 13)//Campion Flowers + Water Plants
		setcross = 7;//RusheSeed

	if( cross == 8 && cross2 == 8)//Elephant Ear Plant + Elephant Ear Plant
		setcross = 8;//ElephantEarPlantrSeed

	if( cross == 7 && cross2 == 9)//Rushes + Fern
		setcross = 8;//ElephantEarPlantrSeed

	if( cross == 6 && cross2 == 10)//Pampas Grass + Ponytail Palm
		setcross = 8;//ElephantEarPlantrSeed

	if( cross == 5 && cross2 == 11)//Lilies + Small Palm
		setcross = 8;//ElephantEarPlantrSeed

	if( cross == 4 && cross2 == 12)//Bulrushes + Century Plant
		setcross = 8;//ElephantEarPlantrSeed

	if( cross == 3 && cross2 == 13)//Snowdrops + Water Plants
		setcross = 8;//ElephantEarPlantrSeed

	if( cross == 2 && cross2 == 14)//Poppies + Snake Plant
		setcross = 8;//ElephantEarPlantrSeed

	if( cross == 1 && cross2 == 15)//Campion Flowers + Prickly Pear Cactus
		setcross = 8;//ElephantEarPlantrSeed

	if( cross == 9 && cross2 == 9)//Fern + Fern
		setcross = 9;//FernSeed

	if( cross == 8 && cross2 == 10)//Elephant Ear Plant + Ponytail Palm
		setcross = 9;//FernSeed

	if( cross == 7 && cross2 == 11)//Rushes + Small Palm
		setcross = 9;//FernSeed

	if( cross == 6 && cross2 == 12)//Pampas Grass + Century Plant
		setcross = 9;//FernSeed

	if( cross == 5 && cross2 == 13)//Lilies + Water Plants
		setcross = 9;//FernSeed

	if( cross == 4 && cross2 == 14)//Bulrushes + Snake Plant
		setcross = 9;//FernSeed

	if( cross == 3 && cross2 == 15)//Snowdrops + Prickly Pear Cactus
		setcross = 9;//FernSeed

	if( cross == 2 && cross2 == 16)//Poppies + Barrel Cactus
		setcross = 9;//FernSeed

	if( cross == 1 && cross2 == 17)//Campion Flowers + Tribarrel Cactus
		setcross = 9;//FernSeed

	if( cross == 10 && cross2 == 10)//Ponytail Palm + Ponytail Palm
		setcross = 10;//PonytailPalmSeed

	if( cross == 9 && cross2 == 11)//Fern + Small Palm
		setcross = 10;//PonytailPalmSeed

	if( cross == 8 && cross2 == 12)//Elephant Ear Plant + Century Plant
		setcross = 10;//PonytailPalmSeed

	if( cross == 7 && cross2 == 13)//Rushes + Water Plants
		setcross = 10;//PonytailPalmSeed

	if( cross == 6 && cross2 == 14)//Pampas Grass + Snake Plant
		setcross = 10;//PonytailPalmSeed

	if( cross == 5 && cross2 == 15)//Lilies + Prickly Pear Cactus
		setcross = 10;//PonytailPalmSeed

	if( cross == 4 && cross2 == 16)//Bulrushes + Barrel Cactus
		setcross = 10;//PonytailPalmSeed

	if( cross == 3 && cross2 == 17)//Snowdrops + Tribarrel Cactus
		setcross = 10;//PonytailPalmSeed

	if( cross == 11 && cross2 == 11)//Small Palm + Small Palm
		setcross = 11;//SmallPalmSeed

	if( cross == 10 && cross2 == 12)//Ponytail Palm + Century Plant
		setcross = 11;//SmallPalmSeed

	if( cross == 9 && cross2 == 13)//Fern + Water Plants
		setcross = 11;//SmallPalmSeed

	if( cross == 8 && cross2 == 14)//Elephant Ear Plant + Snake Plant
		setcross = 11;//SmallPalmSeed

	if( cross == 7 && cross2 == 15)//Rushes + Prickly Pear Cactus
		setcross = 11;//SmallPalmSeed

	if( cross == 6 && cross2 == 16)//Pampas Grass + Barrel Cactus
		setcross = 11;//SmallPalmSeed

	if( cross == 5 && cross2 == 17)//Lilies + Tribarrel Cactus
		setcross = 11;//SmallPalmSeed

	if( cross == 12 && cross2 == 12)//Century Plant + Century Plant
		setcross = 12;//CenturyPlantSeed

	if( cross == 11 && cross2 == 13)//Small Palm + Water Plants
		setcross = 12;//CenturyPlantSeed

	if( cross == 10 && cross2 == 14)//Ponytail Palm + Snake Plant
		setcross = 12;//CenturyPlantSeed

	if( cross == 9 && cross2 == 15)//Fern + Prickly Pear Cactus
		setcross = 12;//CenturyPlantSeed

	if( cross == 8 && cross2 == 16)//Elephant Ear Plant + Barrel Cactus
		setcross = 12;//CenturyPlantSeed

	if( cross == 7 && cross2 == 17)//Rushes + Tribarrel Cactus
		setcross = 12;//CenturyPlantSeed

	if( cross == 13 && cross2 == 13)//Water Plants + Water Plants
		setcross = 13;//WaterPlantSeed

	if( cross == 12 && cross2 == 14)//Century Plant + Snake Plant
		setcross = 13;//WaterPlantSeed

	if( cross == 11 && cross2 == 15)//Small Palm + Prickly Pear Cactus
		setcross = 13;//WaterPlantSeed

	if( cross == 10 && cross2 == 16)//Ponytail Palm + Barrel Cactus
		setcross = 13;//WaterPlantSeed

	if( cross == 9 && cross2 == 17)//Fern + Tribarrel Cactus
		setcross = 13;//WaterPlantSeed

	if( cross == 14 && cross2 == 14)//Snake Plant + Snake Plant
		setcross = 14;//SnakePlantSeed

	if( cross == 13 && cross2 == 15)//Water Plants + Prickly Pear Cactus
		setcross = 14;//SnakePlantSeed

	if( cross == 12 && cross2 == 16)//Century Plant + Barrel Cactus
		setcross = 14;//SnakePlantSeed

	if( cross == 11 && cross2 == 17)//Small Palm + Tribarrel Cactus
		setcross = 14;//SnakePlantSeed

	if( cross == 15 && cross2 == 15)//Prickly Pear Cactus + Prickly Pear Cactus
		setcross = 15;//PricklyPearCactusSeed

	if( cross == 14 && cross2 == 16)//Snake Plant + Barrel Cactus
		setcross = 15;//PricklyPearCactusSeed

	if( cross == 13 && cross2 == 17)//Water Plants + Tribarrel Cactus
		setcross = 15;//PricklyPearCactusSeed

	if( cross == 16 && cross2 == 16)//Barrel Cactus + Barrel Cactus
		setcross = 16;//BarrelCactusSeed

	if( cross == 15 && cross2 == 17)//Prickly Pear Cactus + Tribarrel Cactus
		setcross = 16;//BarrelCactusSeed

	if( cross == 17 && cross2 == 17)//Tribarrel Cactus + Tribarrel Cactus
		setcross = 17;//TribarrelCactusSeed

	if( cross < 1 || cross2 > 17 || isNaN( cross ) || isNaN( cross2 )) return false;
	if( !setcross ) setcross = Math.floor( ( cross + cross2 ) / 2 );
	myTarget.SetTag( "PlantCross", "1," + setcross + ",1" );
	return true;
}

function SeedColorsSet(myTarget, iUsed)
{
	var Seeds = myTarget.GetTag("Seed");
	var plantInfo = iUsed.GetTag("PlantInfo")
	var tplantInfo = myTarget.GetTag("PlantInfo")

	if( !Seeds || !plantInfo || !tplantInfo )
	{
		return false;
	}

	var infoLength = plantInfo.split(",");
	var tinfoLength = tplantInfo.split(",");
	var Seedlength = Seeds.split(",");

	if( Seedlength.length != 3 || infoLength.length != 4 || tinfoLength.length != 4 )
	{
		return false;
	}

	var iplantColor = parseInt( infoLength[2] );
	var tplantColor = parseInt( tinfoLength[2] );

	var availableSeeds = parseInt( Seedlength[0] );
	var remainingSeeds = parseInt( Seedlength[1] );

	// Define color combination object
	var colorMap = {
		"0_0": 0, // Plain + Plain

		"1645_1645": 33,    // Red + Red = Bright Red
		"1645_1341": 13,    // Red + Blue = Purple
		"1645_2213": 1135,  // Red + Yellow = Orange
		"1645_13": 1645,    // Red + Purple = Red
		"1645_1435": 1645,  // Red + Green = Red
		"1645_1135": 1645,  // Red + Orange = Red
		"1645_0": 0,        // Red + Plain = Plain

		"1341_1341": 5,     // Blue + Blue = Bright Blue
		"1341_1645": 13,    // Blue + Red = Purple
		"1341_2213": 1435,  // Blue + Yellow = Green
		"1341_13": 1341,    // Blue + Purple = Blue
		"1341_1435": 1341,  // Blue + Green = Blue
		"1341_1135": 1341,  // Blue + Orange = Blue
		"1341_0": 0,        // Blue + Plain = Plain

		"2213_2213": 56,    // Yellow + Yellow = Bright Yellow
		"2213_1645": 1135,  // Yellow + Red = Orange
		"2213_1341": 1435,  // Yellow + Blue = Green
		"2213_13": 2213,    // Yellow + Purple = Yellow
		"2213_1435": 2213,  // Yellow + Green = Yellow
		"2213_1135": 2213,  // Yellow + Orange = Yellow
		"2213_0": 0,        // Yellow + Plain = Plain

		"13_1645": 1645,    // Purple + Red = Red
		"13_1341": 1341,    // Purple + Blue = Blue
		"13_2213": 2213,    // Purple + Yellow = Yellow
		"13_13": 16,        // Purple + Purple = Bright Purple
		"13_1435": 1341,    // Purple + Green = Blue
		"13_1135": 1645,    // Purple + Orange = Red
		"13_0": 0,          // Purple + Plain = Plain

		"1435_1645": 1645,  // Green + Red = Red
		"1435_1341": 1341,  // Green + Blue = Blue
		"1435_2213": 2213,  // Green + Yellow = Yellow
		"1435_13": 1341,    // Green + Purple = Blue
		"1435_1435": 66,    // Green + Green = Bright Green
		"1435_1135": 2213,  // Green + Orange = Yellow
		"1435_0": 0,        // Green + Plain = Plain

		"1135_1645": 1645,  // Orange + Red = Red
		"1135_1341": 1341,  // Orange + Blue = Blue
		"1135_2213": 2213,  // Orange + Yellow = Yellow
		"1135_13": 1645,    // Orange + Purple = Red
		"1135_1435": 2213,  // Orange + Green = Yellow
		"1135_1135": 43,    // Orange + Orange = Bright Orange
		"1135_0": 0,        // Orange + Plain = Plain

		"1117_1117": 1117,  // Black + Black
		"1117_0": 1117,     // Black + plain

		"1153_1153": 1153,  // White + White
		"1153_0": 1153,     // Black + plain

		"1166_1166": 1166,  // Pink + Pink
		"1166_0": 1166,     // Pink + plain

		"1158_1158": 1158,  // Magenta + Magenta
		"1158_0": 1158,     // Magenta + plain

		"1173_1173": 1173,  // Aqua + Aqua
		"1173_0": 1173,     // Aqua + plain

		"1161_1161": 1161,  // FireRed + FireRed
		"1161_0": 1161,     // FireRed + plain
	};

	// Build key for the color combination
	var key = iplantColor.toString() + "_" + tplantColor.toString();

	// Get hue from the object
	var reverseKey = tplantColor.toString() + "_" + iplantColor.toString();
	var sethue = colorMap.hasOwnProperty( key ) ? colorMap[key] : ( colorMap.hasOwnProperty( reverseKey ) ? colorMap[reverseKey] : ( iplantColor == tplantColor ? tplantColor : Math.min( iplantColor, tplantColor )));

	myTarget.SetTag("Seed", availableSeeds + "," + remainingSeeds + "," + sethue);
	return true;
}


// Harvest a mature seed, or recover the original seed when emptying a stage-1 bowl.
function GatherSeeds( pUser, plant, recoverSeed )
{
	if( !CanUsePlant( pUser, plant )) return false;
	var socket = pUser.socket;
	var stage = Number( plant.GetTag( "PlantStage" ));
	var info = String( plant.GetTag( "PlantInfo" )).split( "," );
	var seeds = String( plant.GetTag( "Seed" )).split( "," );
	var crossed = String( plant.GetTag( "PlantCross" )).split( "," );
	var rare = GetRareSeeds( plant );
	var type, hue;
	// Recovering a newly planted seed uses the plant's original breed and hue, not the pollinated offspring.
	if( recoverSeed )
	{
		if( stage != 1 || info.length != 4 ) return false;
		type = Number( info[0] );
		hue = Number( info[2] );
	}
	else
	{
		if( stage != 9 || seeds.length != 3 || crossed.length != 3 ) return false;
		if( rare.length )
		{
			var pair = rare[0].split( ":" );
			type = Number( pair[0] );
			hue = Number( pair[1] );
		}
		else if( Number( seeds[0] ) > 0 )
		{
			type = Number( crossed[1] );
			hue = Number( seeds[2] );
		}
		else
		{
			socket.SysMessage( "This plant has no seeds ready to gather." ); // This plant has no seeds to gather!
			return false;
		}
	}
	if( !PlantSeedDefinitions[type] ) return false;
	// Create the seed in the player's backpack before deducting it from the plant's available yield.
	var item = CreateDFNItem( socket, pUser, PlantSeedDefinitions[type], 1, "ITEM", true, hue );
	if( !ValidateObject( item )) return false;
	// DFN color defaults must not override the inherited or mutated hue.
	item.colour = hue;
	item.Refresh();
	if( !recoverSeed )
	{
		if( rare.length )
		{
			rare.shift();
			plant.SetTag( "PlantRareSeeds", rare.length ? rare.join( "," ) : null );
			socket.SysMessage( "You harvest a special seed!" );
		}
		else
		{
			seeds[0] = Number( seeds[0] ) - 1;
			plant.SetTag( "Seed", seeds.join( "," ));
			socket.SysMessage( "You harvest a seed." ); // You gather seeds from the plant.
		}
	}
	return true;
}

function EmptyBowlGump( pUser, iUsed )
{
	var socket = pUser.socket;
	var gumpID = scriptID + 0xffff;
	var EmptyBowlGump = new Gump;
	socket.tempObj = iUsed;
	var plantStage = iUsed.GetTag( "PlantStage" )

	EmptyBowlGump.AddBackground( 50, 50, 200, 150, 0xE10 );

	EmptyBowlGump.AddPicture( 45, 45, 0xCEF );
	EmptyBowlGump.AddPicture( 45, 118, 0xCF0 );

	EmptyBowlGump.AddPicture( 211, 45, 0xCEB );
	EmptyBowlGump.AddPicture( 211, 118, 0xCEC );

	EmptyBowlGump.AddText( 90, 70, 0x44, "Empty the bowl?" );

	EmptyBowlGump.AddPicture( 90, 100, 0x1602 );
	EmptyBowlGump.AddGump( 140, 102, 0x15E1 );
	EmptyBowlGump.AddPicture( 160, 100, 0x15FD );

	if( plantStage != 14 && plantStage < 2 ) //BowlOfDirt
		EmptyBowlGump.AddPicture( 156, 130, 0xDCF ); // Seed

	EmptyBowlGump.AddButton( 98, 150, 0x47E, 0x480, 14, 14, 14 ); // Cancel

	EmptyBowlGump.AddButton( 138, 151, 0xD2, 0xD2, 13, 13, 13 ); // Help
	EmptyBowlGump.AddText( 143, 151, 0x835, "?" );

	EmptyBowlGump.AddButton( 168, 150, 0x481, 0x483, 15, 15, 15 ); // Ok
    EmptyBowlGump.Send( socket );
	EmptyBowlGump.Free();
}

// Recognize filled water pitchers; initialize legacy liquid tags and migrate the older UsesLeft tag.
function IsWaterPitcher( item )
{
	if( !ValidateObject( item ) || ( item.id != 0x1f9e && item.id != 0x1f9d && item.id != 0x0ff8 && item.id != 0x0ff9 )) return false;
	var contents = item.GetTag( "ContentsType" );
	var legacy = item.GetTag( "UsesLeft" );
	if( contents && contents != 2 && String( contents ).toLowerCase() != "water" ) return false;
	if( String( contents ).toLowerCase() == "water" )
		item.SetTag( "ContentsType", 2 );
	if( !contents )
	{
		item.SetTag( "ContentsType", 2 );
		item.SetTag( "ContentsName", "water" );
		item.SetTag( "EmptyGlass", 3 );
		if( !legacy && item.usesLeft == 0 ) item.usesLeft = 5;
	}
	if( legacy != null && legacy !== "" && Number( legacy ) > 0 )
	{
		item.usesLeft = Number( legacy );
		item.SetTag( "UsesLeft", null );
	}
	return item.usesLeft > 0;
}

// Search the player's pack and nested containers for a usable water pitcher.
function FindWaterPitcher( container )
{
	if( !ValidateObject( container )) return null;
	for( var item = container.FirstItem(); !container.FinishedItems(); item = container.NextItem() )
	{
		if( IsWaterPitcher( item )) return item;
		if( ValidateObject( item ) && item.type == 1 )
		{
			var pitcher = FindWaterPitcher( item );
			if( ValidateObject( pitcher )) return pitcher;
		}
	}
	return null;
}

function addWater( pUser, iUsed )
{
	WaterPlantFromPitcher( pUser, iUsed, FindWaterPitcher( pUser.pack ));
}

// Used by both the plant gump and direct pitcher targeting. Consume exactly one use of water.
function WaterPlantFromPitcher( pUser, plant, pitcher )
{
	if( !ValidateObject( pUser ) || !pUser.socket ) return false;
	var socket = pUser.socket;
	if( !CanUsePlant( pUser, plant ))
	{
		socket.SysMessage( "You can only water a plant you own." );
		return false;
	}
	var stage = Number( plant.GetTag( "PlantStage" ));
	if( stage != 14 && ( stage < 1 || stage > 9 )) return false;
	var water = Math.max( 0, Number( plant.GetTag( "water" )) || 0 );
	// Check if water level is max.
	if( water >= 4 )
	{
		socket.SysMessage( GetDictionaryEntry( 19126, socket.language )); // You can't add water to this plant.
		return false;
	}
	// Check that the selected pitcher is valid, contains water, and belongs to the player.
	if( !ValidateObject( pitcher ) || GetPackOwner( pitcher, 0 ) != pUser || !IsWaterPitcher( pitcher ))
	{
		socket.SysMessage( "You need a pitcher of water in your backpack." );
		return false;
	}
	// Increase water level.
	plant.SetTag( "water", water + 1 );
	// Reduce uses remaining in pitcher by 1.
	pitcher.usesLeft--;
	// Pitcher is empty; update the liquid tags and switch the graphic to the empty pitcher.
	if( pitcher.usesLeft <= 0 )
	{
		pitcher.SetTag( "ContentsName", "nothing" );
		pitcher.SetTag( "ContentsType", 1 );
		pitcher.SetTag( "EmptyGlass", 3 );
		pitcher.SetTag( "UsesLeft", null );
		TriggerEvent( 2100, "switchPitcherID", socket, pitcher );
	}
	pitcher.Refresh();
	plant.Refresh();
	// Inform user.
	socket.SysMessage( GetDictionaryEntry( 19127, socket.language )); // You soften the dirt with water.
	if( water + 1 > 2 ) socket.SysMessage( "The soil is now too wet for optimal growth." );
	pUser.SoundEffect( 0x4e, 1 );
	return true;
}

function addPotion( pUser, iUsed, button )
{
	var socket = pUser.socket;

	pUser.socket.tempObj = iUsed;
	pUser.SetTempTag( "ButtonPushed", button );// 7 = poison, 8 = cure, 9 = heal, 10 = strength
	pUser.CustomTarget( 0 );
}

/** @type { ( tSock: Socket, target: Character | Item | null ) => void } */
function onCallback0( pSock, myTarget )
{
	var iUsed = pSock.tempObj;
	var pUser = pSock.currentChar;
	var buttonPushed = pUser.GetTempTag( "ButtonPushed" ); // 7 = poison, 8 = cure, 9 = heal, 10 = strength

	//Define maximum potion count
	var maxPotionCount = 4; // Change this value to the desired maximum potion count

	// Check if the target is an item
	if( pSock.GetByte( 11 ) == 255 || !CanUsePlant( pUser, iUsed ) || !ValidateObject( myTarget ) || !myTarget.isItem )
		return false;

	var potionInfo = iUsed.GetTag( "Potions" );
	if( !potionInfo ) 
	{
		return false;
	}

	var potionLength = potionInfo.split(",");
	if( potionLength.length != 4 )
	{
		return false;
	}

	var greaterPoison = parseInt( potionLength[0] );
	var greaterCure = parseInt( potionLength[1] );
	var greaterHeal = parseInt( potionLength[2] );
	var greaterStrength = parseInt( potionLength[3] );

	// Check if the item is in the user's backpack
	var itemOwner = GetPackOwner( myTarget, 0 );
	if( itemOwner !== pUser )
	{
		pSock.SysMessage( GetDictionaryEntry( 1763, pSock.language )); //That item must be in your backpack before it can be used.
		return false;
	}

	var potionTypeIDs = {
		7: ["greaterpoisonpotion", "0X0F0A-C"],
		8: ["greatercurepotion", "0X0F07-C"],
		9: ["greaterhealpotion", "0X0F0C-C"],
		10: ["greaterstrengthpotion", "0X0F09-B"]
	};

	var potionType = potionTypeIDs[buttonPushed];

	if( !potionType ) 
	{
		pSock.SysMessage( GetDictionaryEntry( 19129, pSock.language ));//You don't have any strong potions of that type in your pack.
		
		return false;
	}

	if( myTarget.sectionID.toLowerCase() != potionType[0].toLowerCase() && myTarget.sectionID.toLowerCase() != potionType[1].toLowerCase() )
	{
		pSock.SysMessage( GetDictionaryEntry( 19129, pSock.language ));//You don't have any strong potions of that type in your pack.
		return false;
	}

	if( iUsed.GetTag( "PlantStage" ) == 14 )
	{ //dirt bowl
		pSock.SysMessage( GetDictionaryEntry( 19130, pSock.language ));//You should only pour potions on a plant or seed!
		return false;
	}

	var potionIndex = buttonPushed - 7;
	var potionCount = [greaterPoison, greaterCure, greaterHeal, greaterStrength];
	if( potionCount[potionIndex] >= maxPotionCount )
	{
		pSock.SysMessage( GetDictionaryEntry( 19131, pSock.language ));//The plant is already soaked with this type of potion!
		return false;
	}

	potionCount[potionIndex]++;
	var newPotionInfo = potionCount[0] + "," + potionCount[1] + "," + potionCount[2] + "," + potionCount[3];
	iUsed.SetTag( "Potions", newPotionInfo );

	// Call onUseChecked
	onUseChecked( pUser, iUsed );

	// Decrease target amount or delete if amount is 1
	if( myTarget.amount > 1 )
		myTarget.amount--;
	else
		myTarget.Delete();

	pUser.SoundEffect(0x240, 1);

	return false;
}


function ReproductionGump( pUser, iUsed )
{
	var socket = pUser.socket;
	var ReproductionGump = new Gump;
	socket.tempObj = iUsed;
	var plantStage = iUsed.GetTag("PlantStage")

	ReproductionGump.AddBackground( 50, 50, 200, 205, 0xE10 );

	ReproductionGump.AddGump( 60, 90, 0xE17 );
	ReproductionGump.AddGump( 120, 90, 0xE17 );

	ReproductionGump.AddGump( 60, 145, 0xE17 );
	ReproductionGump.AddGump( 120, 145, 0xE17 );

	ReproductionGump.AddPicture( 45, 45, 0xCEF );
	ReproductionGump.AddPicture(45, 118, 0xCF0 );

	ReproductionGump.AddPicture( 211, 45, 0xCEB );
	ReproductionGump.AddPicture( 211, 118, 0xCEC );

	ReproductionGump.AddButton( 70, 67, 0xD4, 0xD4, 16, 16, 16 ); // Main menu
	ReproductionGump.AddPicture( 57, 65, 0x1600 );

	ReproductionGump.AddText( 108, 67, 0x835, "Reproduction" );

	if( plantStage == 9 )
	{
		ReproductionGump.AddButton( 212, 67, 0xD4, 0xD4, 17, 17, 17 ); // Set to decorative
		ReproductionGump.AddPicture( 202, 68, 0xC61 );
		ReproductionGump.AddText( 216, 66, 0x21, "/" );
	}

	ReproductionGump.AddButton( 80, 116, 0xD4, 0xD4, 18, 18, 18 ); // Pollination
	ReproductionGump.AddPicture( 66, 117, 0x1AA2 );
	AddPollinationState( ReproductionGump, iUsed, 106, 116 );

	ReproductionGump.AddButton( 128, 116, 0xD4, 0xD4, 19, 19, 19 ); // Resources
	ReproductionGump.AddPicture( 113, 120, 0x1021 );
	AddResourcesState( ReproductionGump, iUsed, 149, 116 );

	ReproductionGump.AddButton( 177, 116, 0xD4, 0xD4, 20, 20, 20 ); // Seeds
	ReproductionGump.AddPicture( 160, 121, 0xDCF );
	AddSeedsState( ReproductionGump, iUsed,199, 116 );

	ReproductionGump.AddButton( 70, 163, 0xD2, 0xD2, 21, 21, 21 ); // Gather pollen
	ReproductionGump.AddPicture( 56, 164, 0x1AA2 );

	if( GetPlantHarvestDefinition( iUsed ))
	{
		ReproductionGump.AddButton( 138, 163, 0xD2, 0xD2, 22, 22, 22 ); // Gather resources
		ReproductionGump.AddPicture( 123, 167, 0x1021 );
	}

	ReproductionGump.AddButton( 212, 163, 0xD2, 0xD2, 23, 23, 23 ); // Gather seeds
	ReproductionGump.AddPicture( 195, 168, 0xDCF );
	var harvest = GetPlantHarvestDefinition( iUsed );
	if( harvest ) ReproductionGump.AddText( 65, 187, 0x835, "Harvest: " + harvest[1] );
	ReproductionGump.AddText( 65, 207, 0x835, "Special seeds: " + GetRareSeeds( iUsed ).length );
	var soil = GetPlantResources( iUsed );
	if( soil[0] + soil[1] > 0 )
	{
		ReproductionGump.AddText( 65, 227, 0x835, "Fertile soil: " + soil[0] + "/" + soil[1] );
		ReproductionGump.AddButton( 212, 227, 0xD2, 0xD2, 27, 27, 27 );
	}
	ReproductionGump.Send( socket );
	ReproductionGump.Free();
}

// Only enable species harvests when their existing item definitions and plant associations are verified.
// Fertile dirt remains a separate legacy yield; do not substitute custom items or unrelated reagents.
function GetPlantHarvestDefinition( plant )
{
	return null;
}

function GetHarvestCounter( plant, tag )
{
	var value = plant.GetTag( tag );
	if( !value ) return [0, 8];
	var parts = String( value ).split( "," );
	var ready = Math.min( 8, Math.max( 0, Math.floor( Number( parts[0] ) || 0 )));
	return [ready, Math.min( 8 - ready, Math.max( 0, Math.floor( Number( parts[1] ) || 0 )))];
}

function GetSpeciesHarvest( plant )
{
	return GetPlantHarvestDefinition( plant ) ? GetHarvestCounter( plant, "PlantHarvest" ) : [0, 0];
}

function GetPlantResources( plant )
{
	var info = String( plant.GetTag( "PlantInfo" )).split( "," );
	return info.length == 4 && info[3] == 1 ? GetHarvestCounter( plant, "PlantResources" ) : [0, 0];
}

function ProduceHarvest( plant, tag, counter )
{
	if( counter[1] > 0 )
		plant.SetTag( tag, ( counter[0] + 1 ) + "," + ( counter[1] - 1 ));
}

function GatherResources( pUser, plant, fertile )
{
	if( !CanUsePlant( pUser, plant )) return false;
	var counter = fertile ? GetPlantResources( plant ) : GetSpeciesHarvest( plant );
	var definition = fertile ? ["fertiledirt", "fertile soil"] : GetPlantHarvestDefinition( plant );
	var tag = fertile ? "PlantResources" : "PlantHarvest";
	if( plant.GetTag( "PlantStage" ) != 9 || !definition || counter[0] < 1 )
	{
		pUser.socket.SysMessage( "This plant has no resources ready to gather." );
		return false;
	}
	var item = CreateDFNItem( pUser.socket, pUser, definition[0], 1, "ITEM", true );
	if( !ValidateObject( item )) return false;
	plant.SetTag( tag, ( counter[0] - 1 ) + "," + counter[1] );
	pUser.socket.SysMessage( "You gather " + definition[1] + " from the plant." );
	return true;
}

function AddResourcesState( gump, plant, x, y )
{
	var resources = GetSpeciesHarvest( plant );
	gump.AddText( x, y, 0x835, resources[0] + "/" + resources[1] );
}

function AddSeedsState( gump, plant, x, y )
{
	var seeds = String( plant.GetTag( "Seed" )).split( "," );
	var crossed = String( plant.GetTag( "PlantCross" )).split( "," );
	if( seeds.length != 3 || crossed[2] != 1 )
	{
		gump.AddText( x + 5, y, 0x21, "X" );
		return;
	}
	var available = ( Number( seeds[0] ) || 0 ) + GetRareSeeds( plant ).length;
	gump.AddText( x, y, 0x835, available + "/" + Number( seeds[1] ));
}

function AddPollinationState(ReproductionGump, iUsed, x, y)
{
	var status = parseInt( iUsed.GetTag( "PlantStage" ));

	var tCrossedPlants = iUsed.GetTag( "PlantCross" );

	if( !tCrossedPlants ) 
	{
		return false;
	}

	var Crossed = tCrossedPlants.split( "," );
	if( Crossed.length != 3 )
	{
		return false;
	}

	var Pollinated = parseInt( Crossed[0] );

	if( status < 7 || status > 9 || Crossed[2] != 1 )
	{
		ReproductionGump.AddText( x, y, 0x35, "-" );
	}
	else if( status >= 7 && Pollinated == 0 )
	{
		ReproductionGump.AddText( x, y, 0x21, "!" );
	}
	else
	{
		ReproductionGump.AddText( x, y, 0x3F, "+" );
	}
}

function SetToDecorativeGump( pUser, iUsed )
{
	var socket = pUser.socket;
	var SetToDecorativeGump = new Gump;
	socket.tempObj = iUsed;

	SetToDecorativeGump.AddBackground( 50, 50, 200, 150, 0xE10 );

	SetToDecorativeGump.AddPicture( 25, 45, 0xCEB );
	SetToDecorativeGump.AddPicture( 25, 118, 0xCEC );

	SetToDecorativeGump.AddPicture( 227, 45, 0xCEF );
	SetToDecorativeGump.AddPicture( 227, 118, 0xCF0 );

	SetToDecorativeGump.AddText( 115, 85, 0x44, "Set plant" );
	SetToDecorativeGump.AddText( 82, 105, 0x44, "to decorative mode?" );

	SetToDecorativeGump.AddButton( 98, 140, 0x47E, 0x480, 24, 24, 24 ); // Cancel

	SetToDecorativeGump.AddButton( 138, 141, 0xD2, 0xD2, 25, 25, 25 ); // Help
	SetToDecorativeGump.AddText( 143, 141, 0x835, "?" );

	SetToDecorativeGump.AddButton( 168, 140, 0x481, 0x483, 26, 26, 26 ); // Ok
	SetToDecorativeGump.Send( socket );
	SetToDecorativeGump.Free();
}

/** @type { ( myObj: BaseObject, pSocket: Socket ) => string } */
function onTooltip( myPlant ) 
{
	var tooltipText = "";
	var status = parseInt( myPlant.GetTag( "PlantStage" ));
	var plantHealth = myPlant.GetTag( "PlantHealth" );
	var plantInfo = myPlant.GetTag( "PlantInfo" );

	if( !plantInfo )
	{
		return false;
	}

	var infoLength = plantInfo.split( "," );
	if( infoLength.length != 4 )
	{
		return false;
	}

	var plantType = parseInt( infoLength[0] );
	var PlantName = infoLength[1];
	var plantColor = parseInt( infoLength[2] );
	var fertialeDirt = parseInt( infoLength[3] );

	var colorname = "";
	switch( plantColor )
	{
		case 0: colorname = "plain"; break;
		case 1645: colorname = "red"; break;
		case 1341: colorname = "blue"; break;
		case 13: colorname = "purple"; break;
		case 1135: colorname = "orange"; break;
		case 2213: colorname = "yellow"; break;
		case 1435: colorname = "green"; break;
		case 33: colorname = "bright red"; break;
		case 66: colorname = "bright green"; break;
		case 5: colorname = "bright blue"; break;
		case 56: colorname = "bright yellow"; break;
		case 43: colorname = "bright orange"; break;
		case 16: colorname = "bright purple"; break;
		case 1117: colorname = "black"; break;
		case 1153: colorname = "white"; break;
		case 1166: colorname = "pink"; break;
		case 1158: colorname = "magenta"; break;
		case 1173: colorname = "aqua"; break;
		case 1161: colorname = "fire red"; break;
		default: colorname = "plain";
	}

	var healthStatus = {
		10: "Drying",
		11: "Wilted",
		12: "Healthy",
		13: "Vibrant"
	};

	var health = healthStatus[plantHealth] || "Vibrant";

	var waterLevel = myPlant.GetTag( "water" );

	var waterStatus = {
		1: "Hard",
		2: "Soft",
		3: "Squishy",
		4: "Sopping wet"
	};

	var water = waterStatus[waterLevel] || "Hard";

	if( status === 0 || status === 14 ) 
	{
		tooltipText = "A bowl of " + water + " dirt";
	}
	if( status === 1 )
	{
		tooltipText = "A bowl of " + water + " dirt with a " + health + " " + PlantName.toString();
	}
	else if( status >= 2 && status <= 8 )
	{
		tooltipText = "A bowl of " + water + " dirt with a " + health + " " + colorname + " " + PlantName.toString() + " Plant";
	}
	else if( status == 9 )
	{
		tooltipText = "a " + health + " " + colorname + " " + PlantName.toString() + " Plant";
	}

	return tooltipText;
}
