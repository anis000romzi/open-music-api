exports.up = (pgm) => {
  // Songs that were put in another artist's album before ownership was
  // checked become singles of their own artist. This cannot be undone by down.
  pgm.sql(`
    UPDATE songs SET album_id = NULL
    FROM albums
    WHERE songs.album_id = albums.id AND songs.artist <> albums.artist
  `);

  // Deleting an album keeps its songs as singles instead of deleting them.
  pgm.dropConstraint('songs', 'fk_songs.album_id_albums.id');
  pgm.addConstraint(
    'songs',
    'fk_songs.album_id_albums.id',
    'FOREIGN KEY(album_id) REFERENCES albums(id) ON DELETE SET NULL',
  );

  // A genre that is still used by songs cannot be deleted.
  pgm.dropConstraint('songs', 'fk_songs.genre_genres.id');
  pgm.addConstraint(
    'songs',
    'fk_songs.genre_genres.id',
    'FOREIGN KEY(genre) REFERENCES genres(id) ON DELETE RESTRICT',
  );
};

exports.down = (pgm) => {
  pgm.dropConstraint('songs', 'fk_songs.genre_genres.id');
  pgm.addConstraint(
    'songs',
    'fk_songs.genre_genres.id',
    'FOREIGN KEY(genre) REFERENCES genres(id) ON DELETE CASCADE',
  );

  pgm.dropConstraint('songs', 'fk_songs.album_id_albums.id');
  pgm.addConstraint(
    'songs',
    'fk_songs.album_id_albums.id',
    'FOREIGN KEY(album_id) REFERENCES albums(id) ON DELETE CASCADE',
  );
};
