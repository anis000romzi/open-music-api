/* istanbul ignore file */
import pool from '../src/services/postgres/pool';

const AuthenticationsTableTestHelper = {
  async addToken(token: string, userId = 'user-123') {
    const query = {
      text: 'INSERT INTO authentications (token, user_id) VALUES($1, $2)',
      values: [token, userId],
    };

    await pool.query(query);
  },

  async findToken(token: string) {
    const query = {
      text: 'SELECT token, user_id FROM authentications WHERE token = $1',
      values: [token],
    };

    const result = await pool.query(query);

    return result.rows;
  },

  async findTokensByUserId(userId: string) {
    const query = {
      text: 'SELECT token FROM authentications WHERE user_id = $1',
      values: [userId],
    };

    const result = await pool.query(query);

    return result.rows;
  },

  async cleanTable() {
    await pool.query('DELETE FROM authentications WHERE 1=1');
  },
};

export default AuthenticationsTableTestHelper;
