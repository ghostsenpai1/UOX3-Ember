// Ember launch promotion. Change the dates to run a finite campaign; empty
// dates allow claims whenever the era and character age requirements are met.
var launchGiftEnabled = true;
var launchGiftMinimumEra = "aos";
var launchGiftMinimumAgeDays = 30;
var launchGiftStartUTC = ""; // ISO date/time, e.g. 2027-01-01T00:00:00Z
var launchGiftEndUTC = "";   // Exclusive end; empty means no scheduled close
var launchPromoEnabled = true; // Staff-authorized participation bundles

// Existing Ember clothing definitions. Explicit sections make the selection
// predictable and do not introduce new artwork or recreate a retail gift set.
var launchKeepsakes = [
	[ "robe", "Robe" ], [ "cloak", "Cloak" ], [ "boots", "Boots" ],
	[ "shirt", "Shirt" ], [ "fancyshirt", "Dress shirt" ], [ "doublet", "Doublet" ],
	[ "tunic", "Tunic" ], [ "fancydress", "Dress" ], [ "skirt", "Skirt" ],
	[ "kilt", "Kilt" ], [ "longpants", "Trousers" ], [ "bodysash", "Sash" ],
	[ "sandals", "Sandals" ], [ "shoes", "Shoes" ], [ "thighboots", "Tall boots" ],
	[ "bandana", "Bandana" ], [ "floppyhat", "Floppy hat" ], [ "jesterhat", "Jester hat" ]
];

// Original commemorative palette selected from Ember's existing dye groups.
// The numeric hues are supported by the same client hue table as the dye tubs.
var launchHueGroups = [
	[ "Gold", [ 2213, 2214, 2215, 2216, 2217, 2218 ] ],
	[ "Blue", [ 1303, 1304, 1305, 1306, 1307, 1308 ] ],
	[ "Green", [ 1420, 1421, 1422, 1423, 1424, 1425 ] ],
	[ "Violet", [ 1230, 1231, 1232, 1233, 1234, 1235 ] ]
];

var launchInscriptions = [
	"For %s, whose journey helped light the Ember.",
	"%s stood among the first to greet a new dawn.",
	"In honor of %s, adventurer of the changing world.",
	"%s, guardian of the flame.",
	"May the road ahead favor %s.",
	"%s, witness to a new chapter."
];
var launchTaglines = [ "", "From sparks to legends", "A new dawn awaits", "Bound by adventure", "May the Ember endure" ];

// Native named skill properties in skill-id order. All 58 contribute to the
// total, even when excluded from the promotion's selectable skill list.
var launchSkillKeys = ( "alchemy anatomy animallore itemid armslore parrying begging blacksmithing bowcraft peacemaking camping carpentry cartography cooking detectinghidden enticement evaluatingintel healing fishing forensics herding hiding provocation inscription lockpicking magery magicresistance tactics snooping musicianship poisoning archery spiritspeak stealing tailoring taming tasteid tinkering tracking veterinary swordsmanship macefighting fencing wrestling lumberjacking mining meditation stealth removetrap necromancy focus chivalry bushido ninjitsu spellweaving mysticism imbuing throwing" ).split( " " );
var launchSkillLabels = ( "Alchemy|Anatomy|Animal Lore|Item Identification|Arms Lore|Parrying|Begging|Blacksmithing|Fletching|Peacemaking|Camping|Carpentry|Cartography|Cooking|Detect Hidden|Discordance|Evaluate Intelligence|Healing|Fishing|Forensics|Herding|Hiding|Provocation|Inscription|Lockpicking|Magery|Magic Resistance|Tactics|Snooping|Musicianship|Poisoning|Archery|Spirit Speak|Stealing|Tailoring|Animal Taming|Taste Identification|Tinkering|Tracking|Veterinary|Swordsmanship|Mace Fighting|Fencing|Wrestling|Lumberjacking|Mining|Meditation|Stealth|Remove Trap|Necromancy|Focus|Chivalry|Bushido|Ninjitsu|Spellweaving|Mysticism|Imbuing|Throwing" ).split( "|" );
var launchExcludedSkills = [ 3, 4, 6, 10, 13, 20, 36 ];

function LaunchGiftAvailable()
{
	if( !launchGiftEnabled || EraStringToNum( GetServerSetting( "CoreShardEra" )) < EraStringToNum( launchGiftMinimumEra ))
		return false;
	var now = Date.now();
	var start = launchGiftStartUTC ? Date.parse( launchGiftStartUTC ) : 0;
	var end = launchGiftEndUTC ? Date.parse( launchGiftEndUTC ) : Infinity;
	return !isNaN( start ) && !isNaN( end ) && now >= start && now < end;
}

// Reuse Ember's existing shroud, single-piece house decorations and ordinary
// clothing blessing deed. Staff verify participation before issuing the items.
function GrantLaunchPromo( staffSocket, player, kind )
{
	if( !staffSocket || !ValidateObject( staffSocket.currentChar ) || staffSocket.currentChar.commandlevel < 8 ||
		!ValidateObject( player ) || player.npc || !player.socket || player.dead ) return;
	if( !launchPromoEnabled || !LaunchGiftAvailable() )
	{
		staffSocket.SysMessage( "Launch promotions are disabled or outside the claim window." );
		return;
	}
	var tag;
	var sections;
	if( kind == "preorder" )
	{
		tag = "EmberLaunchPreorderGranted";
		sections = [ "hoodedshroudofshadows" ];
	}
	else if( kind == "settler" )
	{
		tag = "EmberLaunchSettlerGranted";
		var houseModels = [ "0x22C4", "0x22DE", "0x22DF", "0x22C9", "0x22E0", "0x22E1" ];
		sections = [ houseModels[RandomNumber( 0, houseModels.length - 1 )], "clothing_bless_deed" ];
	}
	else return;
	if( player.GetTag( tag ))
	{
		staffSocket.SysMessage( "That character already received this participation bundle." );
		return;
	}
	var pack = player.pack;
	if( !ValidateObject( pack ) || pack.totalItemCount + sections.length > pack.maxItems || pack.weight >= pack.weightMax )
	{
		staffSocket.SysMessage( "The player needs room in their backpack." );
		return;
	}
	player.SetTag( tag, 1 );
	var items = [];
	for( var i = 0; i < sections.length; i++ )
	{
		var item = CreateDFNItem( player.socket, player, sections[i], 1, "ITEM", true );
		if( ValidateObject( item )) items.push( item );
		var owner = ValidateObject( item ) ? GetPackOwner( item, 0 ) : null;
		if( !ValidateObject( owner ) || owner.serial != player.serial || pack.weight > pack.weightMax )
		{
			for( var j = 0; j < items.length; j++ ) if( ValidateObject( items[j] )) items[j].Delete();
			player.SetTag( tag, null );
			staffSocket.SysMessage( "The bundle could not be delivered; no claim was recorded." );
			return;
		}
	}
	staffSocket.SysMessage( "Participation bundle delivered to " + player.name + "." );
	player.socket.SysMessage( "You have received an Ember launch participation bundle." );
}

function LaunchGiftEligibility( player )
{
	if( !ValidateObject( player ) || player.npc || !player.socket )
		return "Only a player character may claim a launch gift.";
	if( !LaunchGiftAvailable() )
		return "The launch gift promotion is not available on this shard right now.";
	if( player.GetTag( "EmberLaunchGiftClaimed" ))
		return "This character has already received the launch gift.";
	if( player.createdOn <= 0 || Date.now() - player.createdOn * 60000 < launchGiftMinimumAgeDays * 86400000 )
		return "Your character must be at least " + launchGiftMinimumAgeDays + " days old.";
	if( player.dead )
		return "You must be alive to claim a gift.";
	return "";
}

function NotifyLaunchGift( player )
{
	if( !LaunchGiftEligibility( player ))
		player.socket.SysMessage( "Your Ember launch gift is available! Use 'launchgift to select your reward." );
}

function LaunchSkillGain( player, id )
{
	if( id < 0 || id > 51 || launchExcludedSkills.indexOf( id ) != -1 )
		return 0;
	var total = 0;
	for( var i = 0; i < launchSkillKeys.length; i++ )
		total += Number( player.baseskills[launchSkillKeys[i]] ) || 0;
	var cap = Number( GetServerSetting( "SKILLCAP" ));
	if( EraStringToNum( GetServerSetting( "CoreShardEra" )) >= EraStringToNum( "uor" ))
		cap += Math.max( 0, Math.min( 200, Number( player.GetTag( "VeteranSkillCapBonus" )) || 0 ));
	var key = launchSkillKeys[id];
	return Math.max( 0, Math.min( 50, cap - total, player.skillCaps[key] - player.baseskills[key] ));
}

function LaunchGiftHue( choice )
{
	if( choice == 0 )
		return 0;
	var index = choice - 1;
	return launchHueGroups[Math.floor( index / 6 )][1][index % 6];
}

function OpenLaunchGift( player )
{
	var error = LaunchGiftEligibility( player );
	if( error )
	{
		if( ValidateObject( player ) && player.socket )
			player.socket.SysMessage( error );
		return;
	}
	ShowLaunchGift( player, { step: 0, item: -1, inscription: -1, tagline: 0, hue: 0, skill: -2, page: 0 } );
}

function LaunchGiftButton( gump, token, action, x, y, label, hue )
{
	gump.AddButton( x, y, 4005, 4007, 1, 0, token * 100 + action );
	gump.AddText( x + 35, y, hue || 0, label );
}

function ShowLaunchGift( player, state )
{
	var token = RandomNumber( 1, 1000000 );
	player.SetTempTag( "EmberLaunchGiftToken", token );
	player.SetTempTag( "EmberLaunchGiftWizard", JSON.stringify( state ));
	var g = new Gump;
	g.AddPage( 0 );
	g.AddBackground( 0, 0, 560, 490, 5054 );
	g.AddBackground( 10, 10, 540, 470, 3000 );
	g.AddHTMLGump( 25, 20, 510, 24, 0, 0, "<CENTER>Ember Launch Celebration</CENTER>" );
	var titles = [ "Choose your commemorative garment", "Choose your dedication", "Choose a motto (optional)", "Choose your color", "Choose your character bonus", "Confirm your gifts" ];
	g.AddText( 28, 55, 0, ( state.step + 1 ) + "/6 - " + titles[state.step] );
	if( state.step == 0 )
	{
		for( var i = 0; i < launchKeepsakes.length; i++ )
			LaunchGiftButton( g, token, i + 10, 30 + Math.floor( i / 9 ) * 255, 95 + ( i % 9 ) * 32, launchKeepsakes[i][1] );
	}
	else if( state.step == 1 )
	{
		for( var j = 0; j < launchInscriptions.length; j++ )
			LaunchGiftButton( g, token, j + 10, 30, 95 + j * 45, launchInscriptions[j].replace( "%s", player.name ));
	}
	else if( state.step == 2 )
	{
		for( var k = 0; k < launchTaglines.length; k++ )
			LaunchGiftButton( g, token, k + 10, 30, 95 + k * 35, launchTaglines[k] || "No motto" );
	}
	else if( state.step == 3 )
	{
		LaunchGiftButton( g, token, 10, 30, 90, "Default (may be dyed later)" );
		for( var group = 0; group < 4; group++ )
		{
			var x = 30 + group * 130;
			g.AddText( x, 130, 0, launchHueGroups[group][0] );
			for( var row = 0; row < 6; row++ )
				LaunchGiftButton( g, token, 11 + group * 6 + row, x, 155 + row * 32, "Hue " + ( row + 1 ), launchHueGroups[group][1][row] - 1 );
		}
		g.AddText( 30, 370, 0, "Special colors are permanent." );
	}
	else if( state.step == 4 )
	{
		LaunchGiftButton( g, token, 90, 30, 86, "+5 total stat cap (permanent)" );
		var available = [];
		for( var s = 0; s <= 51; s++ )
			if( launchExcludedSkills.indexOf( s ) == -1 ) available.push( s );
		var offset = state.page * 18;
		for( var n = 0; n < 18 && n + offset < available.length; n++ )
		{
			var id = available[n + offset];
			var gain = LaunchSkillGain( player, id );
			var bx = 30 + Math.floor( n / 9 ) * 260;
			var by = 130 + ( n % 9 ) * 28;
			var label = launchSkillLabels[id] + " (+" + ( gain / 10 ).toFixed( 1 ) + ")";
			if( gain > 0 ) LaunchGiftButton( g, token, id + 10, bx, by, label );
			else g.AddText( bx + 35, by, 0, launchSkillLabels[id] + " (capped)" );
		}
		if( state.page > 0 ) LaunchGiftButton( g, token, 4, 30, 395, "Previous skills" );
		if( offset + 18 < available.length ) LaunchGiftButton( g, token, 5, 290, 395, "More skills" );
	}
	else
	{
		g.AddText( 30, 100, 0, "Keepsake: " + launchKeepsakes[state.item][1] );
		g.AddText( 30, 135, 0, launchInscriptions[state.inscription].replace( "%s", player.name ));
		if( state.tagline ) g.AddText( 30, 165, 0, launchTaglines[state.tagline] );
		g.AddText( 30, 200, 0, "Color: " + ( state.hue ? launchHueGroups[Math.floor(( state.hue - 1 ) / 6 )][0] + " (permanent)" : "Default" ));
		g.AddText( 30, 230, 0, state.skill == -1 ? "+5 total stat cap" : launchSkillLabels[state.skill] + " +" + ( LaunchSkillGain( player, state.skill ) / 10 ).toFixed( 1 ));
		g.AddText( 30, 275, 0, "Each character may claim this gift only once." );
		LaunchGiftButton( g, token, 2, 30, 320, "Claim both gifts" );
	}
	if( state.step > 0 ) LaunchGiftButton( g, token, 1, 30, 447, "Back" );
	LaunchGiftButton( g, token, 3, 400, 447, "Cancel" );
	g.Send( player.socket );
	g.Free();
}

function onGumpPress( socket, button, gumpData )
{
	if( !socket || !ValidateObject( socket.currentChar )) return;
	var player = socket.currentChar;
	var token = Number( player.GetTempTag( "EmberLaunchGiftToken" ));
	if( !token || !button || Math.floor( button / 100 ) != token ) return;
	player.SetTempTag( "EmberLaunchGiftToken", null );
	var raw = player.GetTempTag( "EmberLaunchGiftWizard" );
	player.SetTempTag( "EmberLaunchGiftWizard", null );
	if( !raw ) return;
	var action = button % 100;
	if( action == 3 ) return;
	var error = LaunchGiftEligibility( player );
	if( error ) { socket.SysMessage( error ); return; }
	var state = JSON.parse( String( raw ));
	if( action == 1 && state.step > 0 ) state.step--;
	else if( state.step == 0 && action >= 10 && action < 10 + launchKeepsakes.length ) { state.item = action - 10; state.step++; }
	else if( state.step == 1 && action >= 10 && action < 10 + launchInscriptions.length ) { state.inscription = action - 10; state.step++; }
	else if( state.step == 2 && action >= 10 && action < 10 + launchTaglines.length ) { state.tagline = action - 10; state.step++; }
	else if( state.step == 3 && action >= 10 && action <= 34 ) { state.hue = action - 10; state.step++; }
	else if( state.step == 4 )
	{
		if( action == 4 && state.page > 0 ) state.page--;
		else if( action == 5 && state.page < 2 ) state.page++;
		else if( action == 90 ) { state.skill = -1; state.step++; }
		else if( action >= 10 && action <= 61 && LaunchSkillGain( player, action - 10 ) > 0 ) { state.skill = action - 10; state.step++; }
	}
	else if( state.step == 5 && action == 2 )
	{
		if( ClaimLaunchGift( player, state )) return;
	}
	ShowLaunchGift( player, state );
}

function ClaimLaunchGift( player, state )
{
	var socket = player.socket;
	if( LaunchGiftEligibility( player )) return false;
	var gain = state.skill == -1 ? 0 : LaunchSkillGain( player, state.skill );
	if( state.skill != -1 && gain <= 0 )
	{
		socket.SysMessage( "That skill no longer has room to increase. Choose another bonus." );
		state.step = 4;
		return false;
	}
	var pack = player.pack;
	if( !ValidateObject( pack ) || pack.totalItemCount >= pack.maxItems || pack.weight >= pack.weightMax )
	{
		socket.SysMessage( "Make room in your backpack before claiming your gift." );
		return false;
	}
	player.SetTag( "EmberLaunchGiftClaimed", 1 );
	var item = CreateDFNItem( socket, player, launchKeepsakes[state.item][0], 1, "ITEM", true, LaunchGiftHue( state.hue ));
	var owner = ValidateObject( item ) ? GetPackOwner( item, 0 ) : null;
	if( !ValidateObject( owner ) || owner.serial != player.serial || pack.weight > pack.weightMax )
	{
		if( ValidateObject( item )) item.Delete();
		player.SetTag( "EmberLaunchGiftClaimed", null );
		socket.SysMessage( "The gift could not be placed in your backpack. Try again." );
		return false;
	}
	item.name = "Ember commemorative " + launchKeepsakes[state.item][1].toLowerCase();
	item.isNewbie = true;
	item.isDyeable = state.hue == 0;
	// Cosmetic garments provide no armor defense, so combat armor wear cannot
	// select them. They do not replace or improve ordinary combat equipment.
	for( var resist = 1; resist <= 7; resist++ ) item.Resist( resist, 0 );
	item.SetTag( "EmberLaunchInscription", launchInscriptions[state.inscription].replace( "%s", player.name ));
	item.SetTag( "EmberLaunchMotto", launchTaglines[state.tagline] );
	if( state.hue ) item.SetTag( "EmberLaunchFixedHue", 1 );
	item.AddScriptTrigger( 7701 );
	item.Refresh();
	if( state.skill == -1 )
	{
		player.SetTag( "EmberLaunchStatBonus", 5 );
		player.UpdateStats( 0 );
		socket.SysMessage( "Your total stat cap has permanently increased by 5." );
	}
	else
	{
		var key = launchSkillKeys[state.skill];
		player.baseskills[key] = player.baseskills[key] + gain;
		socket.SysMessage( "Your " + launchSkillLabels[state.skill] + " increased by " + ( gain / 10 ).toFixed( 1 ) + "." );
	}
	socket.SysMessage( "Your personalized keepsake has been placed in your backpack." );
	return true;
}

function onTooltip( item )
{
	var dedication = String( item.GetTag( "EmberLaunchInscription" ) || "" );
	var motto = String( item.GetTag( "EmberLaunchMotto" ) || "" );
	return dedication + ( motto ? "\n" + motto : "" ) + ( item.GetTag( "EmberLaunchFixedHue" ) ? "\nPermanent commemorative hue" : "" );
}
