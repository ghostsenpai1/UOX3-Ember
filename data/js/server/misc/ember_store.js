// Read the administrator's catalog on demand; never sell from an invalid or stale file.
let storeConfig = null;
let storeConfigRevision = null;
let storeConfigError = "";

function LoadStoreConfig()
{
	const file = new UOXCFile();
	let opened = false;
	try
	{
		file.Open( "ember_store.json", "r", "store", true );
		const size = file.Length();
		if( size < 0 ) throw new Error( "Unable to open store configuration." );
		opened = true;
		if( size === 0 || size > 131072 ) throw new Error( "Invalid store configuration file size." );
		let content = "";
		while( !file.EOF() )
		{
			const chunk = file.Read( 511 );
			if( typeof chunk !== "string" || ( !chunk.length && !file.EOF() )) throw new Error( "Unable to read store configuration." );
			content += chunk;
			if( content.length > 131072 ) throw new Error( "Store configuration exceeds its size limit." );
		}
		if( storeConfig && content === storeConfigRevision ) return true;
		const config = JSON.parse( content.replace( /^\uFEFF/, "" ));
		const eras = ["uo", "t2a", "uor", "td", "lbr", "aos", "se", "ml", "sa", "hs", "tol"];
		const integer = ( value, min, max ) => Number.isInteger( value ) && value >= min && value <= max;
		const label = ( value, max ) => typeof value === "string" && value.trim().length > 0 && value.length <= max;
		if( !config || !eras.includes( config.minimumEra ) || !label( config.creditName, 32 ) ||
			!integer( config.pageSize, 1, 4 ) || !integer( config.modernPageSize ?? 6, 1, 6 ) ||
			!integer( config.cartCapacity ?? 10, 1, 20 ) || !integer( config.menuLifetime, 1000, 3600000 ) ||
			!Array.isArray( config.catalog ))
			throw new Error( "Invalid store settings." );
		config.modernCategories ??= ["Featured", "Character", "Equipment", "Decorations", "Mounts", "Miscellaneous"];
		config.faq ??= [];
		config.promoCodes ??= [];
		if( !Array.isArray( config.modernCategories ) || config.modernCategories.length > 50 ||
			config.modernCategories.some( category => !label( category, 64 )) ||
			new Set( config.modernCategories ).size !== config.modernCategories.length ||
			!Array.isArray( config.faq ) || config.faq.length > 30 ||
			config.faq.some( entry => !entry || !label( entry.question, 120 ) || !label( entry.answer, 1000 )) ||
			!Array.isArray( config.promoCodes ))
			throw new Error( "Invalid modern store navigation or FAQ settings." );
		const promoIDs = new Set(), promoCodes = new Set();
		for( const promo of config.promoCodes )
		{
			if( !promo || typeof promo.id !== "string" || !/^[a-zA-Z0-9_-]{1,48}$/.test( promo.id ) ||
				typeof promo.code !== "string" || !/^[a-zA-Z0-9_-]{4,48}$/.test( promo.code ) ||
				promoIDs.has( promo.id ) || promoCodes.has( promo.code.toUpperCase() ) ||
				!integer( promo.credits, 1, 2147483647 ) ||
				( promo.enabled !== undefined && typeof promo.enabled !== "boolean" ))
				throw new Error( "Invalid or duplicate promotional code configuration." );
			promoIDs.add( promo.id );
			promo.code = promo.code.toUpperCase();
			promoCodes.add( promo.code );
		}
		const ids = new Set();
		for( const entry of config.catalog )
		{
			if( !entry || !label( entry.id, 64 ) || ids.has( entry.id ) || !label( entry.category, 64 ) ||
				!label( entry.name, 100 ) || !label( entry.section, 100 ) || !eras.includes( entry.era ) ||
				( entry.description !== undefined && ( typeof entry.description !== "string" || entry.description.length > 512 )) ||
				( entry.enabled !== undefined && typeof entry.enabled !== "boolean" ) ||
				( entry.modernCategory !== undefined && !label( entry.modernCategory, 64 )) ||
				( entry.featured !== undefined && typeof entry.featured !== "boolean" ) ||
				!integer( entry.gold ?? 0, 0, 60000 ) || !integer( entry.credits ?? 0, 0, 2147483647 ))
				throw new Error( "Invalid or duplicate catalog entry: " + ( entry && entry.id ));
			for( const field of ["preview", "hue"] )
			{
				const value = entry[field] ?? 0;
				entry[field] = typeof value === "string" && /^0x[0-9a-f]+$/i.test( value ) ? Number( value ) : value;
				if( !integer( entry[field], 0, 65535 )) throw new Error( "Invalid " + field + " for " + entry.id );
			}
			ids.add( entry.id );
		}
		storeConfig = config;
		storeConfigRevision = content;
		storeConfigError = "";
		return true;
	}
	catch( error )
	{
		storeConfig = null;
		storeConfigRevision = null;
		const message = String( error );
		if( message !== storeConfigError ) Console.Log( "Ember Store configuration error: " + message, "ember_store.log" );
		storeConfigError = message;
		return false;
	}
	finally
	{
		if( opened ) file.Close();
		file.Free();
	}
}

function StoreHTML( value )
{
	return String( value ).replace( /&/g, "&amp;" ).replace( /</g, "&lt;" ).replace( />/g, "&gt;" );
}

const storeMenus = new Map();
const storeCarts = new Map();
const storePromoAttempts = new Map();
let storeButtonID = Math.floor( Math.random() * 100000000 ) + 100;

function StoreMode()
{
	return Number( GetServerSetting( "StoreCurrencyMode" ));
}

function StoreEraAllowed( era )
{
	return EraStringToNum( GetServerSetting( "CoreShardEra" )) >= EraStringToNum( era );
}

function StoreEnabled()
{
	return [1, 2, 3].includes( StoreMode() ) && LoadStoreConfig() &&
		( GetServerSetting( "StoreAllowAllEras" ) || StoreEraAllowed( storeConfig.minimumEra ));
}

function StorePlayer( player )
{
	return ValidateObject( player ) && player.isChar && !player.npc && !player.dead && player.socket && player.account && player.account.id !== 0xffff;
}

function StorePrice( entry, currency )
{
	const price = entry[currency];
	const mode = StoreMode();
	const allowed = currency === "gold" ? ( mode & 1 ) : currency === "credits" ? ( mode & 2 ) : false;
	// Gold refunds fit in one conventional stack; premium balances use signed 32-bit integers.
	return allowed && Number.isInteger( price ) && price > 0 && price <= ( currency === "gold" ? 60000 : 2147483647 ) ? price : 0;
}

function StoreEntries()
{
	return storeConfig.catalog.filter( entry => entry.enabled !== false && StoreEraAllowed( entry.era ) &&
		( StorePrice( entry, "gold" ) || StorePrice( entry, "credits" )));
}

function StoreBalance( player, currency )
{
	return currency === "gold" ? ( ValidateObject( player.pack ) ? player.pack.ResourceCount( 0x0EED, 0 ) : 0 ) : player.account.storeCredits;
}

function StoreCurrencyName( currency )
{
	return currency === "gold" ? "gold" : storeConfig.creditName;
}

function StoreCreditName()
{
	return LoadStoreConfig() ? storeConfig.creditName : "store credits";
}

function StoreActionID( context, action )
{
	// A fresh ID for each rendered action prevents stale replies buying a different item.
	if( ++storeButtonID >= 2147483647 ) storeButtonID = 100;
	context.actions.set( storeButtonID, action );
	return storeButtonID;
}

function StoreButton( gump, context, x, y, text, action, hue = 1152 )
{
	gump.AddButton( x, y, 4005, 4007, 1, 0, StoreActionID( context, action ));
	gump.AddText( x + 34, y, hue, text );
}

function StorePanel( gump, x, y, width, height )
{
	gump.AddTiledGump( x, y, width, height, 2624 );
	gump.AddCheckerTrans( x, y, width, height );
}

function StoreGump( player, width, height )
{
	const gump = new Gump;
	gump.AddPage( 0 );
	gump.AddBackground( 0, 0, width, height, 5054 );
	StorePanel( gump, 14, 14, width - 28, 66 );
	gump.AddHTMLGump( 28, 20, width - 56, 28, false, false, "<BIG><BASEFONT COLOR=#F2D19A>Ember Store</BASEFONT></BIG>" );
	if( StoreMode() & 1 ) gump.AddText( 28, 50, 0x0034, "Backpack gold: " + StoreBalance( player, "gold" ));
	if( StoreMode() & 2 ) gump.AddText( Math.floor( width / 2 ), 50, 1152, storeConfig.creditName + ": " + StoreBalance( player, "credits" ));
	return gump;
}

function StorePreview( gump, entry, x, y )
{
	if( !entry.preview ) return;
	if( entry.hue ) gump.AddPictureColor( x, y, entry.preview, entry.hue );
	else gump.AddPicture( x, y, entry.preview );
}

function StoreContext( player )
{
	const now = Date.now();
	for( const [serial, menu] of storeMenus ) if( menu.expires <= now ) storeMenus.delete( serial );
	return { account: player.account.id, expires: now + storeConfig.menuLifetime, revision: storeConfigRevision, actions: new Map(), textIndex: 0 };
}

function StoreSend( player, gump, context )
{
	player.socket.CloseGump( 7711 + 0xffff, 0 );
	storeMenus.set( player.serial, context );
	gump.Send( player.socket );
	gump.Free();
}

// Use the storefront artwork already installed in 7.0.64+ clients. Older shard
// eras keep the original Ember gump even when a modern client connects.
function StoreUsesModernGump( player )
{
	const socket = player.socket;
	return StoreEraAllowed( "aos" ) && ( socket.clientMajorVer > 7 ||
		( socket.clientMajorVer === 7 && ( socket.clientMinorVer > 0 || socket.clientSubVer >= 64 )));
}

function StoreModernButton( gump, context, x, y, label, action, wide = false, selected = false )
{
	const normal = wide ? ( selected ? 0x9c5f : 0x9c55 ) : 0x9c52;
	const pressed = wide ? 0x9c5f : 0x9c5c;
	gump.AddButton( x, y, normal, pressed, 1, 0, StoreActionID( context, action ));
	StoreModernLabel( gump, context, "AddHTMLGump", x, y + 3, wide ? 125 : 64, 22, false, false, "<CENTER><BASEFONT COLOR=#FFFFFF>" + StoreHTML( label ) + "</BASEFONT></CENTER>" );
}

function StoreModernLabel( gump, context, method, ...args )
{
	gump[method]( ...args );
	++context.textIndex;
}

function StoreModernFrame( player, context )
{
	const gump = new Gump;
	gump.AddPage( 0 );
	// Reference the existing client art directly; no art files are generated or distributed.
	gump.AddGump( 0, 0, 0x9c49 );
	// The currency slot begins with a native coin icon; the number belongs to its right.
	gump.AddGump( 36, 74, 0x9c56 );
	const primary = StoreMode() & 1 ? "gold" : "credits";
	StoreModernLabel( gump, context, "AddCroppedText", 59, 75, 0x01c7, 100, 18, StoreBalance( player, primary ).toLocaleString() );
	if( StoreMode() === 3 )
	{
		StoreModernLabel( gump, context, "AddCroppedText", 36, 100, 1152, 128, 20, "Credits: " + StoreBalance( player, "credits" ).toLocaleString() );
	}
	else StoreModernLabel( gump, context, "AddCroppedText", 36, 100, 1152, 128, 20, StoreCurrencyName( primary ) );
	return gump;
}

function StoreCart( player )
{
	const now = Date.now();
	for( const [serial, cart] of storeCarts ) if( cart.expires <= now ) storeCarts.delete( serial );
	let cart = storeCarts.get( player.serial );
	if( !cart || cart.account !== player.account.id || cart.revision !== storeConfigRevision )
	{
		cart = { account: player.account.id, revision: storeConfigRevision, lines: [], expires: 0 };
		storeCarts.set( player.serial, cart );
	}
	cart.expires = now + storeConfig.menuLifetime;
	return cart;
}

function StoreCartCount( cart )
{
	return cart.lines.reduce( ( total, line ) => total + line.quantity, 0 );
}

function StoreCartTotals( cart )
{
	const totals = { gold: 0, credits: 0 };
	for( const line of cart.lines ) totals[line.currency] += line.price * line.quantity;
	return totals;
}

function StoreModernPrice( entry, currency )
{
	const price = StorePrice( entry, currency );
	return price ? price.toLocaleString() + " " + StoreCurrencyName( currency ) : "";
}

function StoreModernView( player, view )
{
	if( !StoreEnabled() ) { player.SysMessage( "The store is currently unavailable." ); return; }
	OpenModernStore( player, view.category, view.page, view.search, view.sort, view.categoryPage, view.screen, view.cartPage, view.productID, view.sortCurrency );
}

function StoreModernCategory( entry )
{
	return entry.modernCategory || ( entry.category === "Appearance" ? "Character" : entry.category === "Home decor" ? "Decorations" : entry.category );
}

function OpenModernStore( player, category = null, page = 0, search = "", sort = "catalog", categoryPage = 0, screen = "catalog", cartPage = 0, productID = null, sortCurrency = null )
{
	const entries = StoreEntries();
	const cart = StoreCart( player );
	// A change in shard currency or era settings invalidates affected cart lines.
	cart.lines = cart.lines.filter( line => entries.some( entry => entry.id === line.id && StorePrice( entry, line.currency ) === line.price ));
	const categories = [null, ...new Set( [...storeConfig.modernCategories, ...entries.map( StoreModernCategory )] )];
	if( !categories.includes( category )) category = null;
	let products = category === "Featured" ? entries.filter( entry => entry.featured || StoreModernCategory( entry ) === category ) :
		category ? entries.filter( entry => StoreModernCategory( entry ) === category ) : entries.slice();
	search = String( search || "" ).trim().slice( 0, 60 );
	if( search ) products = products.filter( entry => ( entry.name + " " + ( entry.description || "" )).toLowerCase().includes( search.toLowerCase() ));
	if( !["gold", "credits"].includes( sortCurrency ) || !( StoreMode() & ( sortCurrency === "gold" ? 1 : 2 ))) sortCurrency = StoreMode() & 1 ? "gold" : "credits";
	if( sort === "name" ) products.sort( ( a, b ) => a.name.localeCompare( b.name ));
	else if( sort === "priceLow" || sort === "priceHigh" )
	{
		products.sort( ( a, b ) => {
			const first = StorePrice( a, sortCurrency ), second = StorePrice( b, sortCurrency );
			if( !first || !second ) return first ? -1 : second ? 1 : 0;
			return sort === "priceLow" ? first - second : second - first;
		});
	}
	else if( sort === "newest" ) products.reverse();
	const pageSize = storeConfig.modernPageSize ?? 6;
	const lastPage = Math.max( 0, Math.ceil( products.length / pageSize ) - 1 );
	page = Math.max( 0, Math.min( page, lastPage ));
	const categoryPageSize = 7;
	const lastCategoryPage = Math.max( 0, Math.ceil( categories.length / categoryPageSize ) - 1 );
	categoryPage = Math.max( 0, Math.min( categoryPage, lastCategoryPage ));
	const view = { category, page, search, sort, categoryPage, screen, cartPage, productID, sortCurrency, modern: true };
	const context = StoreContext( player );
	const gump = StoreModernFrame( player, context );
	gump.AddButton( 585, 38, screen === "cart" || screen === "checkout" ? 0x9c5e : 0x9c54, 0x9c5e, 1, 0, StoreActionID( context, { ...view, screen: "cart", cartPage: 0 } ));
	StoreModernLabel( gump, context, "AddHTMLGump", 600, 41, 105, 22, false, false, "<CENTER><BASEFONT COLOR=#FFFFFF>Cart: " + StoreCartCount( cart ) + "/" + ( storeConfig.cartCapacity ?? 10 ) + "</BASEFONT></CENTER>" );
	if( StoreMode() === 3 ) StoreModernButton( gump, context, 437, 38, sortCurrency === "gold" ? "Sort: Gold" : "Sort: Credits", { ...view, sortCurrency: sortCurrency === "gold" ? "credits" : "gold", screen: "catalog", page: 0 }, true );
	const menuY = 124;
	categories.slice( categoryPage * categoryPageSize, ( categoryPage + 1 ) * categoryPageSize ).forEach( ( name, index ) => {
		StoreModernButton( gump, context, 36, menuY + index * 26, name || "All items", { ...view, category: name, search: "", page: 0, screen: "catalog" }, true, category === name && screen === "catalog" );
	});
	if( categoryPage > 0 ) StoreModernButton( gump, context, 36, 307, "Back", { ...view, categoryPage: categoryPage - 1 } );
	if( categoryPage < lastCategoryPage ) StoreModernButton( gump, context, 101, 307, "More", { ...view, categoryPage: categoryPage + 1 } );
	StoreModernButton( gump, context, 36, 334, "Promotional Code", { ...view, screen: "promo" }, true, screen === "promo" );
	StoreModernButton( gump, context, 36, 360, "FAQ", { ...view, screen: "faq" }, true, screen === "faq" );
	gump.AddGump( 36, 386, 0x9c4a );
	StoreModernLabel( gump, context, "AddHTMLGump", 36, 389, 125, 22, false, false, "<CENTER><BASEFONT COLOR=#4D4224>Sort By</BASEFONT></CENTER>" );
	const orders = [["name", "Name"], ["priceLow", "Price: low"], ["priceHigh", "Price: high"], ["newest", "Newest"], ["catalog", "Oldest"]];
	orders.forEach( ( order, index ) => {
		const y = 413 + index * 23;
		const art = sort === order[0] ? 0x9c4f : 0x9c4e;
		gump.AddButton( 39, y, art, art, 1, 0, StoreActionID( context, { ...view, page: 0, sort: order[0], screen: "catalog" } ));
		StoreModernLabel( gump, context, "AddText", 66, y, 1152, order[1] );
		if( order[0] === "priceLow" || order[0] === "priceHigh" ) gump.AddGump( 138, y, order[0] === "priceLow" ? 0x9c60 : 0x9c61 );
	});
	gump.AddGump( 167, 74, 0x9c4c );
	if( screen === "promo" || screen === "faq" )
	{
		StoreDrawHelp( gump, context, view );
		StoreSend( player, gump, context );
		return;
	}
	if( screen === "cart" || screen === "checkout" )
	{
		StoreDrawCart( player, gump, context, view, cart, entries );
		StoreSend( player, gump, context );
		return;
	}
	if( screen === "details" )
	{
		const entry = entries.find( item => item.id === productID );
		if( entry )
		{
			StorePreview( gump, entry, 208, 148 );
			StoreModernLabel( gump, context, "AddHTMLGump", 300, 107, 390, 50, false, false, "<BIG><BASEFONT COLOR=#F2D19A>" + StoreHTML( entry.name ) + "</BASEFONT></BIG>" );
			StoreModernLabel( gump, context, "AddHTMLGump", 300, 166, 390, 150, false, false, "<BASEFONT COLOR=#FFFFFF>" + StoreHTML( entry.description || "" ) + "</BASEFONT>" );
			for( const [currency, y] of [["gold", 330], ["credits", 381]] )
			{
				const price = StorePrice( entry, currency );
				if( !price ) continue;
				if( currency === "gold" ) gump.AddGump( 300, y, 0x9c56 );
				StoreModernLabel( gump, context, "AddText", 324, y + 2, currency === "gold" ? 0x01c7 : 1152, StoreModernPrice( entry, currency ) );
				StoreModernButton( gump, context, 550, y - 4, "Add to cart", { ...view, kind: "add", productID: entry.id, currency, price }, true );
			}
			StoreModernButton( gump, context, 180, 515, "Back to items", { ...view, screen: "catalog" }, true );
			StoreSend( player, gump, context );
			return;
		}
		view.screen = "catalog";
	}
	if( !products.length )
	{
		StoreModernLabel( gump, context, "AddText", 198, 108, 1152, "No items match your filters." );
	}
	products.slice( page * pageSize, ( page + 1 ) * pageSize ).forEach( ( entry, index ) => {
		const x = 168 + ( index % 3 ) * 186, y = 76 + Math.floor( index / 3 ) * 219;
		// The installed store tile is a single gold-bordered clickable control.
		// Its built-in information marker opens the product's details and currency choices.
		gump.AddButton( x, y, 0x9c4b, 0x9c4b, 1, 0, StoreActionID( context, { ...view, screen: "details", productID: entry.id } ));
		StoreModernLabel( gump, context, "AddHTMLGump", x + 12, y + 10, 159, 45, false, false, "<BASEFONT COLOR=#FFFFFF>" + StoreHTML( entry.name ) + "</BASEFONT>" );
		StorePreview( gump, entry, x + 80, y + 95 );
		const currencies = ["gold", "credits"].filter( currency => StorePrice( entry, currency ));
		currencies.forEach( ( currency, index ) => {
			const priceY = y + ( currencies.length > 1 ? 165 + index * 23 : 188 );
			if( currency === "gold" || currencies.length === 1 ) gump.AddGump( x + 34, priceY, 0x9c56 );
			const text = StorePrice( entry, currency ).toLocaleString() + ( currencies.length > 1 ? ( currency === "gold" ? " gold" : " credits" ) : "" );
			StoreModernLabel( gump, context, "AddCroppedText", x + 58, priceY + 2, currency === "gold" ? 0x01c7 : 1152, 119, 20, text );
		});
	});
	// Search and page controls remain in the client frame, and all actions keep filter state.
	gump.AddBackground( 175, 514, 190, 25, 0x2486 );
	StoreModernButton( gump, context, 371, 515, "Search", { ...view, page: 0, readSearch: true } );
	if( page > 0 ) gump.AddButton( 451, 515, 0x9c50, 0x9c5a, 1, 0, StoreActionID( context, { ...view, page: page - 1 } ));
	StoreModernLabel( gump, context, "AddText", 530, 519, 1152, ( page + 1 ) + "/" + ( lastPage + 1 ));
	if( page < lastPage ) gump.AddButton( 597, 515, 0x9c51, 0x9c5b, 1, 0, StoreActionID( context, { ...view, page: page + 1 } ));
	StoreModernButton( gump, context, 662, 515, "Close", { close: true } );
	// Ember requires nonempty default text. Add the entry last, using the actual text-vector index.
	gump.AddTextEntryLimited( 181, 517, 178, 19, 0, 1, context.textIndex, search || " ", 60 );
	StoreSend( player, gump, context );
}

function StoreDrawCart( player, gump, context, view, cart, entries )
{
	const totals = StoreCartTotals( cart );
	const buy = view.screen === "checkout";
	StoreModernLabel( gump, context, "AddText", 195, 100, 0x0034, buy ? "Confirm your order" : "Shopping cart" );
	if( !cart.lines.length ) StoreModernLabel( gump, context, "AddText", 195, 135, 1152, "Your cart is empty." );
	if( buy )
	{
		StoreModernLabel( gump, context, "AddHTMLGump", 195, 145, 500, 90, false, false, "<BASEFONT COLOR=#FFFFFF>Purchase " + StoreCartCount( cart ) + " items? Items will be delivered to your backpack. If a delivery fails, the remaining items stay in your cart.</BASEFONT>" );
	}
	else
	{
		const lastPage = Math.max( 0, Math.ceil( cart.lines.length / 5 ) - 1 );
		view.cartPage = Math.max( 0, Math.min( view.cartPage, lastPage ));
		cart.lines.slice( view.cartPage * 5, ( view.cartPage + 1 ) * 5 ).forEach( ( line, index ) => {
			const entry = entries.find( item => item.id === line.id );
			const y = 130 + index * 55;
			StoreModernLabel( gump, context, "AddCroppedText", 195, y, 1152, 270, 22, entry.name );
			StoreModernLabel( gump, context, "AddCroppedText", 195, y + 23, 1152, 270, 22, line.quantity + " x " + StoreModernPrice( entry, line.currency ) );
			const action = { ...view, productID: line.id, currency: line.currency, price: line.price };
			StoreModernButton( gump, context, 475, y + 8, "-", { ...action, kind: "subtract" } );
			StoreModernButton( gump, context, 542, y + 8, "+", { ...action, kind: "add" } );
			StoreModernButton( gump, context, 609, y + 8, "Remove", { ...action, kind: "remove" } );
		});
		if( view.cartPage > 0 ) StoreModernButton( gump, context, 195, 410, "Prev", { ...view, cartPage: view.cartPage - 1 } );
		if( view.cartPage < lastPage ) StoreModernButton( gump, context, 265, 410, "Next", { ...view, cartPage: view.cartPage + 1 } );
	}
	for( const [currency, y] of [["gold", 455], ["credits", 478]] )
	{
		if( totals[currency] ) StoreModernLabel( gump, context, "AddText", 195, y, currency === "gold" ? 0x0034 : 1152, "Total: " + totals[currency].toLocaleString() + " " + StoreCurrencyName( currency ));
	}
	StoreModernButton( gump, context, 180, 515, buy ? "Back to cart" : "Keep browsing", { ...view, screen: buy ? "cart" : "catalog" }, true );
	if( cart.lines.length ) StoreModernButton( gump, context, 580, 515, buy ? "Place order" : "Checkout", { ...view, screen: "checkout", kind: buy ? "checkout" : undefined }, true );
}

function StoreDrawHelp( gump, context, view )
{
	const faq = view.screen === "faq";
	StoreModernLabel( gump, context, "AddText", 195, 100, 0x0034, faq ? "Frequently asked questions" : "Redeem a promotional code" );
	StoreModernButton( gump, context, 180, 515, "Back to items", { ...view, screen: "catalog" }, true );
	if( faq )
	{
		const content = storeConfig.faq.map( entry => "<BASEFONT COLOR=#F2D19A>" + StoreHTML( entry.question ) + "</BASEFONT><BR><BASEFONT COLOR=#FFFFFF>" + StoreHTML( entry.answer ) + "</BASEFONT><BR><BR>" ).join( "" );
		StoreModernLabel( gump, context, "AddHTMLGump", 195, 135, 505, 342, false, true, content || "<BASEFONT COLOR=#FFFFFF>No FAQ entries are configured.</BASEFONT>" );
		return;
	}
	if( !( StoreMode() & 2 ) || !storeConfig.promoCodes.some( promo => promo.enabled !== false ))
	{
		StoreModernLabel( gump, context, "AddText", 195, 147, 1152, "No promotional codes are currently available." );
		return;
	}
	StoreModernLabel( gump, context, "AddHTMLGump", 195, 145, 500, 75, false, false, "<BASEFONT COLOR=#FFFFFF>Enter your promotional code below. Each eligible code can be redeemed only once per account for " + StoreHTML( storeConfig.creditName ) + ".</BASEFONT>" );
	gump.AddBackground( 195, 240, 310, 30, 0x2486 );
	StoreModernButton( gump, context, 530, 241, "Redeem", { ...view, kind: "redeem" }, true );
	// The entry must be last and have nonempty initial text for Ember's gump API.
	gump.AddTextEntryLimited( 202, 245, 296, 20, 0, 1, context.textIndex, " ", 48 );
}

function StorePromoLedger( accountID, mode, promoID )
{
	const file = new UOXCFile();
	let opened = false;
	try
	{
		file.Open( "Account_" + accountID + ".txt", mode, "StoreRedemptions" );
		const length = file.Length();
		if( length < 0 ) throw new Error( "Unable to open redemption ledger." );
		opened = true;
		if( length > 131072 ) throw new Error( "Redemption ledger is too large." );
		if( mode === "a" )
		{
			if( promoID ) file.Write( promoID + "\n" );
			return "";
		}
		let content = "";
		while( !file.EOF() )
		{
			const chunk = file.Read( 511 );
			if( typeof chunk !== "string" || ( !chunk.length && !file.EOF() )) throw new Error( "Unable to read redemption ledger." );
			content += chunk;
			if( content.length > 131072 ) throw new Error( "Redemption ledger exceeds its size limit." );
		}
		const records = content.split( /\r?\n/ ).filter( Boolean );
		if( records.some( id => !/^[a-zA-Z0-9_-]{1,48}$/.test( id )) || ( content && !content.endsWith( "\n" )))
			throw new Error( "Invalid redemption ledger." );
		return records;
	}
	finally
	{
		if( opened ) file.Close();
		file.Free();
	}
}

function StoreRedeemPromo( player, input )
{
	if( !( StoreMode() & 2 )) { player.SysMessage( "Promotional credits are disabled on this shard." ); return; }
	const account = player.account, accountID = account.id;
	const now = Date.now();
	for( const [id, attempt] of storePromoAttempts ) if( attempt.expires <= now ) storePromoAttempts.delete( id );
	let attempt = storePromoAttempts.get( accountID );
	if( !attempt ) { attempt = { count: 0, expires: now + 60000 }; storePromoAttempts.set( accountID, attempt ); }
	if( attempt.count >= 5 ) { player.SysMessage( "Too many redemption attempts. Please try again later." ); return; }
	++attempt.count;
	const code = String( input || "" ).trim().toUpperCase();
	const promo = storeConfig.promoCodes.find( entry => entry.enabled !== false && entry.code === code );
	if( !promo ) { player.SysMessage( "That promotional code is not valid or is unavailable." ); return; }
	if( account.storeCredits + promo.credits > 2147483647 ) { player.SysMessage( "Your credit balance cannot hold this reward." ); return; }
	try
	{
		// Create an empty ledger if necessary, then read it. Failure to read is not
		// interpreted as an unclaimed code. Never truncate the account history.
		StorePromoLedger( accountID, "a" );
		const previous = StorePromoLedger( accountID, "r" );
		if( previous.includes( promo.id )) { player.SysMessage( "Your account has already redeemed that code." ); return; }
		// Reserve before awarding and verify persistence to prevent repeated awards
		// after a script reload or server restart.
		StorePromoLedger( accountID, "a", promo.id );
		if( !StorePromoLedger( accountID, "r" ).includes( promo.id )) throw new Error( "Unable to verify redemption." );
		account.storeCredits += promo.credits;
		Console.Log( "Promotion redeemed account=" + accountID + " id=" + promo.id + " credits=" + promo.credits, "ember_store.log" );
		player.SysMessage( "Promotional code redeemed: " + promo.credits + " " + storeConfig.creditName + "." );
	}
	catch( error )
	{
		Console.Log( "Promotion needs staff review account=" + accountID + " id=" + promo.id + " reason=" + error, "ember_store.log" );
		player.SysMessage( "The promotional code could not be processed. Please contact staff." );
	}
}

function OpenStore( player, category = null, page = 0, search = "", sort = "catalog", categoryPage = 0 )
{
	if( !StorePlayer( player )) return;
	storeMenus.delete( player.serial );
	if( !StoreEnabled() ) { player.SysMessage( "The store is unavailable on this shard." ); return; }
	if( StoreUsesModernGump( player ))
	{
		OpenModernStore( player, category, page, search, sort, categoryPage );
		return;
	}
	const entries = StoreEntries();
	const categories = [null, ...new Set( entries.map( entry => entry.category ))];
	const context = StoreContext( player );
	if( !categories.includes( category )) category = null;
	const products = category ? entries.filter( entry => entry.category === category ) : entries;
	const pageSize = Math.max( 1, Math.min( 4, storeConfig.pageSize ));
	const lastPage = Math.max( 0, Math.ceil( products.length / pageSize ) - 1 );
	page = Math.max( 0, Math.min( page, lastPage ));
	const tabRows = Math.ceil( categories.length / 4 );
	const contentY = 101 + tabRows * 30;
	const footerY = contentY + 322;
	const gump = StoreGump( player, 690, footerY + 52 );
	StorePanel( gump, 14, 88, 662, tabRows * 30 + 4 );
	categories.forEach( ( name, index ) => {
		const x = 24 + ( index % 4 ) * 164;
		const y = 96 + Math.floor( index / 4 ) * 30;
		StoreButton( gump, context, x, y, name || "All items", { category: name, page: 0 }, name === category ? 0x0034 : 1152 );
	});
	if( !products.length ) gump.AddText( 28, contentY + 30, 0, "No items are currently available." );
	products.slice( page * pageSize, ( page + 1 ) * pageSize ).forEach( ( entry, index ) => {
		const x = 16 + ( index % 2 ) * 332;
		const y = contentY + Math.floor( index / 2 ) * 158;
		gump.AddBackground( x, y, 324, 150, 5120 );
		StorePanel( gump, x + 8, y + 8, 308, 134 );
		StorePreview( gump, entry, x + 16, y + 18 );
		gump.AddCroppedText( x + 94, y + 15, 1152, 218, 22, entry.name );
		gump.AddHTMLGump( x + 94, y + 42, 214, 42, false, false, "<BASEFONT COLOR=#D6D6D6>" + StoreHTML( entry.description || "" ) + "</BASEFONT>" );
		for( const [currency, offset] of [["gold", 90], ["credits", 116]] )
		{
			const price = StorePrice( entry, currency );
			if( price ) StoreButton( gump, context, x + 94, y + offset, price + " " + StoreCurrencyName( currency ), { id: entry.id, currency, price, page, category }, currency === "gold" ? 0x0034 : 1152 );
		}
	});
	StorePanel( gump, 14, footerY, 662, 36 );
	gump.AddText( 28, footerY + 9, 1152, products.length + " items  |  Page " + ( page + 1 ) + "/" + ( lastPage + 1 ));
	if( page > 0 ) StoreButton( gump, context, 300, footerY + 8, "Previous", { category, page: page - 1 } );
	if( page < lastPage ) StoreButton( gump, context, 430, footerY + 8, "Next", { category, page: page + 1 } );
	StoreButton( gump, context, 560, footerY + 8, "Close", { close: true } );
	StoreSend( player, gump, context );
}

function ConfirmStorePurchase( player, entry, action )
{
	const context = StoreContext( player );
	// Modern storefront purchases are handled by the cart; this is the legacy confirmation.
	const gump = StoreGump( player, 570, 240 );
	StorePanel( gump, 14, 88, 542, 138 );
	StorePreview( gump, entry, 30, 104 );
	gump.AddText( 130, 106, 1152, "Purchase 1 x " + entry.name + "?" );
	gump.AddText( 130, 142, 0x0034, "Total: " + action.price + " " + StoreCurrencyName( action.currency ));
	StoreButton( gump, context, 130, 184, "Confirm purchase", { ...action, confirm: true } );
	StoreButton( gump, context, 370, 184, "Back", { category: action.category, page: action.page } );
	StoreSend( player, gump, context );
}

function onGumpPress( socket, buttonID, gumpData )
{
	const player = socket.currentChar;
	if( !StorePlayer( player )) return;
	const context = storeMenus.get( player.serial );
	if( !context || context.account !== player.account.id || context.expires <= Date.now() ) return;
	const action = context.actions.get( buttonID );
	if( !action ) { if( buttonID === 0 ) storeMenus.delete( player.serial ); return; }
	storeMenus.delete( player.serial );
	if( action.close ) return;
	if( !StoreEnabled() ) { player.SysMessage( "The store is currently unavailable." ); return; }
	if( context.revision !== storeConfigRevision )
	{
		player.SysMessage( "The store catalog has changed. Please review the updated offers." );
		OpenStore( player );
		return;
	}
	if( action.modern )
	{
		if( !StoreUsesModernGump( player )) { OpenStore( player ); return; }
		if( action.readSearch ) action.search = String( gumpData.getEdit( 0 ) || "" );
		const cart = StoreCart( player );
		if( action.kind === "checkout" )
		{
			StoreCheckout( player, cart, context.revision );
			action.screen = "cart";
		}
		else if( action.kind === "redeem" )
		{
			StoreRedeemPromo( player, gumpData.getEdit( 0 ));
		}
		else if( action.kind )
		{
			const entry = StoreEntries().find( product => product.id === action.productID );
			const line = cart.lines.find( item => item.id === action.productID && item.currency === action.currency );
			if( action.kind === "add" )
			{
				if( !entry || !action.price || StorePrice( entry, action.currency ) !== action.price ) player.SysMessage( "The offer has changed." );
				else if( StoreCartCount( cart ) >= ( storeConfig.cartCapacity ?? 10 )) player.SysMessage( "Your cart is full." );
				else if( line ) ++line.quantity;
				else cart.lines.push( { id: entry.id, currency: action.currency, price: action.price, quantity: 1 } );
			}
			else if( line && action.kind === "subtract" ) --line.quantity;
			else if( line && action.kind === "remove" ) line.quantity = 0;
			cart.lines = cart.lines.filter( item => item.quantity > 0 );
		}
		StoreModernView( player, action );
		return;
	}
	if( !action.id )
	{
		const search = action.readSearch ? gumpData.getEdit( 0 ) : action.search;
		OpenStore( player, action.category, action.page, search, action.sort, action.categoryPage );
		return;
	}
	const entry = StoreEntries().find( product => product.id === action.id );
	if( !entry || StorePrice( entry, action.currency ) !== action.price ) { player.SysMessage( "The offer has changed." ); OpenStore( player ); return; }
	if( action.confirm )
	{
		PurchaseStoreItem( player, entry, action.currency, action.price, context.revision );
		OpenStore( player, action.category, action.page, action.search, action.sort, action.categoryPage );
	}
	else ConfirmStorePurchase( player, entry, action );
}

function StoreCheckout( player, cart, revision )
{
	if( !cart.lines.length ) return;
	const entries = StoreEntries();
	if( cart.lines.some( line => !entries.some( entry => entry.id === line.id && StorePrice( entry, line.currency ) === line.price )))
	{
		player.SysMessage( "An offer in your cart has changed. Please review your cart." );
		return;
	}
	const totals = StoreCartTotals( cart );
	for( const currency of ["gold", "credits"] )
	{
		if( totals[currency] > StoreBalance( player, currency ))
		{
			player.SysMessage( "You do not have enough " + StoreCurrencyName( currency ) + "." );
			return;
		}
	}
	// Deliver one item at a time through the existing checked purchase path.
	// Completed items are removed immediately; failed/undelivered items remain unpaid.
	let delivered = 0;
	for( const line of cart.lines )
	{
		const entry = entries.find( product => product.id === line.id );
		while( line.quantity > 0 )
		{
			if( !PurchaseStoreItem( player, entry, line.currency, line.price, revision )) break;
			--line.quantity;
			++delivered;
		}
		if( line.quantity > 0 ) break;
	}
	cart.lines = cart.lines.filter( line => line.quantity > 0 );
	if( delivered ) player.SysMessage( delivered + " item(s) delivered. " + StoreCartCount( cart ) + " remaining in your cart." );
}

function PurchaseStoreItem( player, entry, currency, price, revision )
{
	if( !StorePlayer( player ) || !StoreEnabled() ) return false;
	if( revision !== storeConfigRevision ) { player.SysMessage( "The store catalog has changed. Please review the updated offers." ); return false; }
	if( !StoreEraAllowed( entry.era ) || StorePrice( entry, currency ) !== price ) return false;
	if( StoreBalance( player, currency ) < price ) { player.SysMessage( "You do not have enough " + StoreCurrencyName( currency ) + "." ); return false; }
	const pack = player.pack;
	if( !ValidateObject( pack ) ) { player.SysMessage( "You need a backpack." ); return false; }
	let item = null;
	let paid = 0;
	try
	{
		item = CreateDFNItem( null, null, entry.section, 1, "ITEM", false, 0xffff, player.worldnumber, player.instanceID );
		if( !ValidateObject( item ) || item.container || item.id === 0 ) throw new Error( "Invalid item definition" );
		const weight = item.weight * Math.max( 1, item.amount );
		if( pack.totalItemCount + 1 + ( Number( item.totalItemCount ) || 0 ) > pack.maxItems || pack.weight + weight > pack.weightMax || player.weight + weight > player.weightMax * 100 ) throw new Error( "Insufficient backpack capacity" );
		item.container = pack;
		if( !ValidateObject( item.container ) || item.container.serial !== pack.serial ) throw new Error( "Item placement failed" );
		item.PlaceInPack( false );
		if( !ValidateObject( item ) || !ValidateObject( item.container ) || item.container.serial !== pack.serial ) throw new Error( "Item placement failed" );
		if( pack.totalItemCount > pack.maxItems || pack.weight > pack.weightMax || player.weight > player.weightMax * 100 ) throw new Error( "Insufficient backpack capacity" );
		if( currency === "gold" ) paid = pack.UseResource( price, 0x0EED, 0 );
		else
		{
			const balance = player.account.storeCredits;
			if( balance < price ) throw new Error( "Insufficient credits" );
			player.account.storeCredits = balance - price;
			paid = price;
		}
		if( paid !== price ) throw new Error( "Payment failed" );
	}
	catch( error )
	{
		if( ValidateObject( item )) item.Delete();
		if( paid > 0 )
		{
			if( currency === "credits" ) player.account.storeCredits += paid;
			else if( !ValidateObject( CreateDFNItem( player.socket, player, "0x0EED", paid, "ITEM", true )))
				Console.Log( "Refund needs staff review account=" + player.account.id + " gold=" + paid, "ember_store.log" );
		}
		Console.Log( "Purchase failed account=" + player.account.id + " item=" + entry.id + " reason=" + error.message, "ember_store.log" );
		player.SysMessage( "Purchase failed. Check your funds and backpack space." );
		return false;
	}
	Console.Log( "Purchase account=" + player.account.id + " character=" + player.serial + " item=" + entry.id + " serial=" + item.serial + " currency=" + currency + " amount=" + price, "ember_store.log" );
	player.SysMessage( "Purchased " + entry.name + ". Check your backpack." );
	return true;
}
