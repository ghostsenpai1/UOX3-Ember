// Predefined read-only books. Writable player books retain their .bok storage.
const bookFolder = "books";
const maximumBookBytes = 262144;

function ReadBookJson( filename )
{
	if( typeof filename !== "string" || !/^[^\\/:*?"<>|]+\.json$/i.test( filename ) || filename.includes( ".." ))
		throw new Error( "Invalid book filename" );
	const file = new UOXCFile();
	let opened = false;
	try
	{
		file.Open( filename, "r", bookFolder, true );
		const size = file.Length();
		if( size < 0 ) throw new Error( "Cannot open " + filename );
		opened = true;
		if( size === 0 || size > maximumBookBytes ) throw new Error( "Invalid book file size: " + filename );
		let contents = "";
		while( !file.EOF() )
		{
			const chunk = file.ReadUntil( "\n" );
			if( typeof chunk !== "string" )
				throw new Error( "Cannot read " + filename );
			contents += chunk;
			if( contents.length > maximumBookBytes ) throw new Error( "Book file too large: " + filename );
		}
		return JSON.parse( contents.replace( /^\uFEFF/, "" ));
	}
	finally
	{
		if( opened ) file.Close();
		file.Free();
	}
}

function LoadPredefinedBook( id )
{
	try
	{
		const index = ReadBookJson( "book_index.json" );
		if( !index || !Object.prototype.hasOwnProperty.call( index, String( id ))) return null;
		const book = ReadBookJson( index[id] );
		if( !book || book.id !== id || typeof book.title !== "string" || book.title.includes( "\0" ) || book.title.length > 255 ||
			typeof book.author !== "string" || book.author.includes( "\0" ) || book.author.length > 255 ||
			!Array.isArray( book.pages ) || !book.pages.length || book.pages.length > 255 )
			throw new Error( "Invalid book definition " + id );
		// Reject malformed Unicode before sending packets (keep the event available).
		BookBytes( book.title );
		BookBytes( book.author );
		const pages = [];
		for( const page of book.pages )
		{
			if( !Array.isArray( page ) || !page.every( line => typeof line === "string" && line.length <= 255 && !line.includes( "\0" )))
				throw new Error( "Invalid page in book " + id );
			for( const line of page ) BookBytes( line );
			// The classic client displays at most eight lines per page. Preserve overflow.
			if( !page.length ) pages.push( [] );
			else for( let i = 0; i < page.length; i += 8 ) pages.push( page.slice( i, i + 8 ));
		}
		if( pages.length > 255 ) throw new Error( "Too many pages in book " + id );
		return { title: book.title, author: book.author, pages: pages };
	}
	catch( error )
	{
		Console.Warning( "Books: " + error );
		return null;
	}
}

function IsPredefinedBook( item )
{
	return ValidateObject( item ) && item.type === 11 && item.morex !== 666 && item.morex !== 999;
}

function BookBytes( value )
{
	return unescape( encodeURIComponent( value ));
}

function WriteBookBytes( packet, offset, bytes )
{
	for( let i = 0; i < bytes.length; ++i ) packet.WriteByte( offset + i, bytes.charCodeAt( i ));
	packet.WriteByte( offset + bytes.length, 0 );
	return offset + bytes.length + 1;
}

function SendBookHeader( socket, serial, book )
{
	const title = BookBytes( book.title );
	const author = BookBytes( book.author );
	const size = 17 + title.length + author.length;
	if( size > 0xFFFF ) return false;
	const packet = new Packet();
	try
	{
		packet.ReserveSize( size );
		packet.WriteByte( 0, 0xD4 );
		packet.WriteShort( 1, size );
		packet.WriteLong( 3, serial );
		packet.WriteByte( 7, 1 );
		packet.WriteByte( 8, 0 );
		packet.WriteShort( 9, book.pages.length );
		packet.WriteShort( 11, title.length + 1 );
		const offset = WriteBookBytes( packet, 13, title );
		packet.WriteShort( offset, author.length + 1 );
		WriteBookBytes( packet, offset + 2, author );
		socket.Send( packet );
		return true;
	}
	finally { packet.Free(); }
}

function SendBookPage( socket, serial, book, pageNumber )
{
	if( pageNumber < 1 || pageNumber > book.pages.length ) return;
	const lines = book.pages[pageNumber - 1].map( BookBytes );
	let size = 13;
	for( const line of lines ) size += line.length + 1;
	if( size > 0xFFFF ) return;
	const packet = new Packet();
	try
	{
		packet.ReserveSize( size );
		packet.WriteByte( 0, 0x66 );
		packet.WriteShort( 1, size );
		packet.WriteLong( 3, serial );
		packet.WriteShort( 7, 1 );
		packet.WriteShort( 9, pageNumber );
		packet.WriteShort( 11, lines.length );
		let offset = 13;
		for( const line of lines ) offset = WriteBookBytes( packet, offset, line );
		socket.Send( packet );
	}
	finally { packet.Free(); }
}

function onUseChecked( player, item )
{
	if( !ValidateObject( player ) || !player.socket || !IsPredefinedBook( item )) return false;
	const book = LoadPredefinedBook( item.more );
	if( !book ) return false;
	if( SendBookHeader( player.socket, item.serial, book ))
		SendBookPage( player.socket, item.serial, book, 1 );
	return false;
}

// The native packet receiver has already consumed the entire 0x66 packet.
function onPacketReceive( socket, packetNumber )
{
	if( packetNumber !== 0x66 || socket.GetWord( 1 ) < 13 ) return true;
	const pageCount = socket.GetWord( 7 );
	if( pageCount < 1 || pageCount > 255 || socket.GetWord( 1 ) !== 9 + 4 * pageCount ) return true;
	const item = CalcItemFromSer( socket.GetDWord( 3 ));
	if( !IsPredefinedBook( item )) return true;
	const book = LoadPredefinedBook( item.more );
	if( book )
	{
		for( let page = 0; page < pageCount; ++page )
			SendBookPage( socket, item.serial, book, socket.GetWord( 9 + 4 * page ));
	}
	return true;
}
