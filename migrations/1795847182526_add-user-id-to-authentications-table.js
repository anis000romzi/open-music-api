exports.up = (pgm) => {
  pgm.sql('DELETE FROM authentications');

  pgm.addColumn('authentications', {
    user_id: {
      type: 'VARCHAR(50)',
      notNull: true,
    },
  });

  pgm.addConstraint(
    'authentications',
    'fk_authentications.user_id_users.id',
    'FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE',
  );

  pgm.createIndex('authentications', 'user_id');
};

exports.down = (pgm) => {
  // Dropping the column also drops its constraint and index.
  pgm.dropColumn('authentications', 'user_id');
};
